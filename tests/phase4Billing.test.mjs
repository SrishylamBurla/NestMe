import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gateways, extendTerm, validReference, paymentRow, reconcileOrder } from "../src/lib/billing.js";
import { BASIC_PLAN, ACTIVE_ACCOUNT,activeSubscriptionQuery,listingAccessFor } from "../src/lib/securityRules.js";
import { ApiError } from "../src/lib/requestSecurity.js";

const user="507f1f77bcf86cd799439011";
const order={user,plan:"basic",amount:99900,currency:"INR",provider:"razorpay",externalId:"order_abc",_id:"razorpay:order_abc",status:"pending"};
const payment={id:"pay_xyz",order_id:"order_abc",status:"captured",currency:"INR",amount:99900};
const razorpay=items=>()=>({orders:{fetchPayments:async id=>{assert.equal(id,order.externalId);return {items};}}});
test("provider availability requires matched key and webhook settings",()=>{
 const env={RAZORPAY_KEY_ID:"rzp_test_a",NEXT_PUBLIC_RAZORPAY_KEY_ID:"rzp_test_a",RAZORPAY_KEY_SECRET:"fixture",RAZORPAY_WEBHOOK_SECRET:"fixture"};
 assert.equal(gateways(env)[0].amount,99900);
 assert.equal(gateways(env)[0].test,true);
 assert(!JSON.stringify(gateways(env)).includes("fixture"));
 assert.deepEqual(gateways({...env,NEXT_PUBLIC_RAZORPAY_KEY_ID:"wrong"}),[]);
 assert.deepEqual(gateways({...env,RAZORPAY_WEBHOOK_SECRET:""}),[]);
 const stripe=gateways({STRIPE_SECRET_KEY:"sk_test_a",STRIPE_WEBHOOK_SECRET:"test",NEXT_PUBLIC_APP_URL:"https://example.org"});
 assert.equal(stripe[0].amount,1200);
 assert.equal(stripe[0].currency,"USD");
});
test("renewals carry days forward and expired access starts today",()=>{
 const now=new Date("2026-12-20T10:00:00Z");
 assert.equal(extendTerm(now,new Date("2026-12-31T10:00:00Z")).toISOString(),"2027-01-30T10:00:00.000Z");
 assert.equal(+extendTerm(now,new Date(0)),+now+30*86400000);
 assert.equal(+extendTerm(now,null),+now+30*86400000);
 assert.equal(listingAccessFor({role:"user"},1).canPost,false);
 assert.equal(listingAccessFor({role:"agent"},500).canPost,true);
});
test("order references are bounded, provider specific and scalar",()=>{
 assert(validReference("razorpay","order_x"));
 assert(validReference("stripe","cs_test_x"));
 for(const value of ["pay_1",null,{$ne:""},"order_a?","order_"+"x".repeat(300)])assert(!validReference("razorpay",value));
 assert(!validReference("stripe","order_a"));
});
test("billing history omits internal owner, credentials and profile fields",()=>{
 const row=paymentRow({...order,paymentKey:"sensitive",agentProfileId:"x"});
 assert.equal(row.reference,"order_abc");
 for(const field of ["user","paymentKey","agentProfileId","_id"])assert(!(field in row));
});
test("credit checks reject foreign users before making provider calls",async()=>{
 await assert.rejects(reconcileOrder(order,"different",{}),/Unmatched/);
 assert.equal(await reconcileOrder({...order,status:"credited"},user,{}),"credited");
});
test("failed, refunded, partial refund and uncaptured attempts cannot recover access",async()=>{
 for(const changes of [{amount_refunded:1},{refund_status:"full"},{status:"authorized"},{status:"failed"},{order_id:"order_other"},{amount:100},{currency:"USD"}]){
  assert.equal(await reconcileOrder(order,user,{razorpay:razorpay([{...payment,...changes}])}),"pending");
 }
});
test("reconciliation uses the captured payment from the stored Razorpay order",async()=>{
 let calls=0;
 const status=await reconcileOrder(order,user,{razorpay:razorpay([{...payment,status:"failed"},payment]),activate:async(...args)=>{
  assert.deepEqual(args,[user,order._id,payment.id]);calls++;
 }});
 assert.equal(status,"credited");assert.equal(calls,1);
});
test("Stripe recovery requires a paid session and an undisputed unrefunded charge",async()=>{
 const s={...order,provider:"stripe",currency:"usd",amount:1200,externalId:"cs_test_x",_id:"stripe:cs_test_x"};
 const session={id:s.externalId,status:"complete",mode:"payment",currency:"usd",amount_total:1200,payment_status:"paid",payment_intent:"pi_test",metadata:{userId:user,plan:"basic"}};
 let calls=0;
 for(const change of [{refunded:true},{disputed:true},{paid:false},{}]){
  const stripe=()=>({checkout:{sessions:{retrieve:async()=>session}},paymentIntents:{retrieve:async()=>({id:"pi_test",status:"succeeded",latest_charge:{paid:true,...change}})}});
  const status=await reconcileOrder(s,user,{stripe,activate:async()=>{calls++;}});
  assert.equal(status,Object.keys(change).length?"pending":"credited");
 }
 assert.equal(calls,1);
});
test("transaction handler protects a renewal from replay and records the actual USD amount",async()=>{
 const code=readFileSync(new URL("../src/lib/activateSubscription.js",import.meta.url),"utf8").replace(/^import .*$/gm,"").replace("export async function","async function");
 const row={...order,provider:"stripe",externalId:"cs_test_x",_id:"stripe:cs_test_x",amount:1200,currency:"usd",save:async()=>{}};
 const created=[],notifications=[],properties=[],users=[],events=[];
 const endDate=new Date(Date.now()+10*86400000);
 const session={withTransaction:async fn=>fn(),endSession:async()=>{}};
 const query=value=>({session:async()=>value});
 const deps={publishEvent:note=>events.push(note),mongoose:{startSession:async()=>session},extendTerm,BASIC_PLAN,ACTIVE_ACCOUNT,activeSubscriptionQuery,ApiError,
  User:{findOneAndUpdate:async()=>({_id:user,role:"agent"}),updateOne:async(...args)=>users.push(args)},
  PaymentOrder:{findOne:()=>query(row),exists:()=>query(false)},
  AgentProfile:{findOneAndUpdate:async()=>({_id:"profile"})},
  Subscription:{findOne:()=>({sort:()=>query({endDate})}),updateMany:async()=>{},create:async records=>{created.push(...records);return [{_id:"sub"}];}},
  Property:{updateMany:async(...args)=>properties.push(args)},Notification:{create:async records=>notifications.push(...records)}};
 const activate=Function(...Object.keys(deps),code+"\nreturn activateSubscription;")(...Object.values(deps));
 assert.equal((await activate(user,row._id,"pi_test")).alreadyCredited,false);
 assert.equal((await activate(user,row._id,"pi_test")).alreadyCredited,true);
 await assert.rejects(activate(user,row._id,"pi_other"),{status:409});
 assert.equal(created.length,1);assert.equal(created[0].currency,"USD");assert.equal(created[0].price,12);
 assert.equal(+created[0].endDate,+endDate+30*86400000);
 assert.deepEqual(events,notifications);assert.equal(notifications.length,1);assert.equal(properties.length,1);
 assert.deepEqual(properties[0][0],{owner:user,agent:null});
 assert.equal(users[0][1].$set.role,"agent");
});

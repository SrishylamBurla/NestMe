import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BASIC_PLAN, normalizeEmail,validPassword,verifiedPhone,listingAllowed,activeSubscriptionQuery,publicPropertyAccess,validRazorpayPayment,validStripePayment,safeEqual } from "../src/lib/securityRules.js";
import { sessionClaims,validSession,createSession } from "../src/lib/sessionIdentity.js";
import jwt from "jsonwebtoken";
const id="6afc22d67fa622b8cc2bcaf9",other="6afc22d67fa622b8cc2bcafa";
test("identity input cannot accept operator-shaped objects or unverified local phones",()=>{
 assert.equal(normalizeEmail({$ne:null}),null);
 assert.equal(normalizeEmail(" Buyer@Example.com "),"buyer@example.com");
 assert.equal(verifiedPhone("+919876543210"),"9876543210");
 assert.equal(verifiedPhone("9876543210"),null);
 assert.equal(verifiedPhone("+19876543210"),null);
});
test("bcrypt passwords are bounded in bytes, not just characters",()=>{
 assert.equal(validPassword("12345678"),true);
 assert.equal(validPassword("1234567"),false);
 assert.equal(validPassword("😀".repeat(19)),false);
 assert.equal(validPassword({}),false);
});
test("one listing for ordinary users; active agents unlimited; expired agents limited",()=>{
 assert.equal(listingAllowed({role:"user"},null,0),true);
 assert.equal(listingAllowed({role:"user"},null,1),false);
 assert.equal(listingAllowed({role:"user"},{},12),false);
 assert.equal(listingAllowed({role:"agent"},{},500),true);
 assert.equal(listingAllowed({role:"agent"},null,1),false);
 assert.equal(listingAllowed({role:"admin"},null,5),true);
 assert.equal(listingAllowed({role:"admin",accountStatus:"suspended"},null,0),false);
 const now=new Date();
 assert.deepEqual(activeSubscriptionQuery(id,now),{user:id,status:"active",endDate:{$gt:now}});
});
test("pending/rejected property only accessible to its owner, assigned agent or admin",()=>{
 const pending={approvalStatus:"pending",owner:{_id:id}};
 assert.equal(publicPropertyAccess(pending,null),false);
 assert.equal(publicPropertyAccess(pending,{_id:other,role:"user"}),false);
 assert.equal(publicPropertyAccess(pending,{_id:id,role:"user"}),true);
 assert.equal(publicPropertyAccess(pending,{_id:other,role:"admin"}),true);
 assert.equal(publicPropertyAccess(pending,{_id:other,role:"agent"},other),true);
 assert.equal(publicPropertyAccess({...pending,approvalStatus:"approved"},null),true);
});
test("Razorpay capture, stored owner, amount, currency and order ID must match",()=>{
 const order={provider:"razorpay",user:id,plan:"basic",externalId:"order_x",amount:BASIC_PLAN.razorpayAmount,currency:"INR"};
 const payment={id:"pay_x",status:"captured",order_id:"order_x",amount:99900,currency:"INR"};
 assert.equal(validRazorpayPayment(order,payment,id),true);
 for(const fields of [{status:"authorized"},{order_id:"order_y"},{amount:1},{currency:"USD"}])assert.equal(validRazorpayPayment(order,{...payment,...fields},id),false);
 assert.equal(validRazorpayPayment(order,payment,other),false);
 assert.equal(validRazorpayPayment({...order,plan:"pro"},payment,id),false);
});
test("Stripe credits only paid, complete and matching stored checkout sessions",()=>{
 const order={provider:"stripe",user:id,plan:"basic",externalId:"cs_test_x",amount:1200,currency:"usd"};
 const session={id:"cs_test_x",mode:"payment",payment_status:"paid",status:"complete",amount_total:1200,currency:"usd",metadata:{userId:id,plan:"basic"},payment_intent:"pi_x"};
 assert.equal(validStripePayment(order,session,id),true);
 for(const fields of [{status:"open"},{payment_status:"unpaid"},{currency:"inr"},{amount_total:1},{metadata:{userId:other,plan:"basic"}}])assert.equal(validStripePayment(order,{...session,...fields},id),false);
 assert.equal(validStripePayment(order,session,other),false);
});
test("session version changes and suspension invalidate old JWTs",()=>{
 const previous=process.env.JWT_SECRET;process.env.JWT_SECRET="unit-test-only-session-secret-0123456789";
 try{
  const user={_id:id,role:"user",sessionVersion:0,accountStatus:"active"};
  const claims=sessionClaims(createSession(user));assert.ok(claims);
  assert.equal(validSession(user,claims),true);
  assert.equal(validSession({...user,sessionVersion:1},claims),false);
  assert.equal(validSession({...user,accountStatus:"suspended"},claims),false);
  assert.equal(sessionClaims(jwt.sign({id},process.env.JWT_SECRET,{algorithm:"HS384"})),null);
  assert.equal(sessionClaims("garbage"),null);
  assert.equal(safeEqual("abc","abc"),true);assert.equal(safeEqual("abc","ab"),false);
 }finally{if(previous===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previous;}
});
test("release guard: paid subscription routes and registration are not client-role driven",()=>{
 const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
 assert.match(read("src/app/api/auth/register/route.js"),/role:"user"/);
 assert.match(read("src/app/api/agent/subscribe/route.js"),/403/);
 assert.match(read("src/lib/activateSubscription.js"),/withTransaction/);
 assert.match(read("src/lib/activateSubscription.js"),/order\.status==="credited"/);
 assert.match(read("src/lib/listingQuota.js"),/withTransaction/);
 assert.match(read("src/models/PaymentOrder.js"),/paymentKey:1.*unique:true/);
});
test("release guard: the former unprotected admin routes use role enforcement",()=>{
 for(const name of ["users","agents","stats","leads","subscriptions"]){
  const code=readFileSync(new URL("../src/app/api/admin/"+name+"/route.js",import.meta.url),"utf8");
  assert.match(code,/protectedRoute/);assert.match(code,/\["admin"\]/);
 }
});

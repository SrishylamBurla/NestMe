import dotenv from "dotenv";
import mongoose from "mongoose";
import { gateways } from "../src/lib/billing.js";

dotenv.config({path:".env.local",quiet:true});
dotenv.config({quiet:true});
const env=process.env;
let blocked=false;
function check(label, value, required=true){
 console.log(label, value?"OK":"REVIEW");
 if(!value&&required)blocked=true;
}
console.log("NestMe billing • read only • no payment provider calls");
const available=gateways(env);
const onlyTest=process.argv.includes("--test-only");
check("At least one configured checkout method",available.length>0);
let origin;
try {origin=new URL(env.NEXT_PUBLIC_APP_URL);} catch {origin=null;}
const allowed=origin && (origin.protocol==="https:" || (onlyTest && origin.protocol==="http:"&&["localhost","127.0.0.1"].includes(origin.hostname)))
  && !origin.username&&!origin.password&&origin.pathname==="/"&&!origin.search&&!origin.hash;
check("Valid app URL",allowed);
for(const provider of ["razorpay","stripe"]){
 const item=available.find(g=>g.id===provider);
 if(!item){
  console.log(provider,"hidden or incomplete");
  continue;
 }
 console.log(item.name,item.test?"TEST":"LIVE or unrecognized key format",item.currency,item.amount/100);
 if(onlyTest)check(item.name+" test key",item.test);
 if(provider==="razorpay")check("Razorpay public ID matches server and uses a recognized prefix",
    /^rzp_(test|live)_/.test(env.RAZORPAY_KEY_ID)&&env.NEXT_PUBLIC_RAZORPAY_KEY_ID===env.RAZORPAY_KEY_ID);
 if(provider==="stripe")check("Stripe key and webhook secret prefixes",/^(sk|rk)_(test|live)_/.test(env.STRIPE_SECRET_KEY)&&env.STRIPE_WEBHOOK_SECRET.startsWith("whsec_"));
 if(allowed)console.log("Webhook",origin.origin+"/api/payment/"+provider+"/webhook");
}
if(process.argv.includes("--db")){
 try{
  if(!env.MONGO_URI)throw new Error("Missing database configuration");
  await mongoose.connect(env.MONGO_URI,{dbName:env.MONGO_DB_NAME||"irealestate",autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:5000});
  const db=mongoose.connection.db;
  const hello=await db.admin().command({hello:1});
  check("Transaction-capable MongoDB",Boolean(hello.setName||hello.msg==="isdbgrid"));
  const orders=db.collection("paymentorders");
  const indexes=await orders.indexes();
  check("Unique payment key",indexes.some(i=>i.key.paymentKey===1&&i.unique&&Object.keys(i.key).length===1));
  const count=async (label,collection,stages,mandatory=true)=>{
   const [r]=await collection.aggregate([...stages,{$count:"n"}],{maxTimeMS:15000}).toArray();
   console.log(label,r?.n||0);
   if(mandatory&&r?.n)blocked=true;
  };
  await count("Credited orders without a matching subscription and owner",orders,[
   {$match:{status:"credited"}},{$lookup:{from:"subscriptions",localField:"subscriptionId",foreignField:"_id",as:"planRows"}},
   {$match:{$expr:{$not:[{$in:["$user","$planRows.user"]}]}}}
  ]);
  await count("Active subscription duplicates by owner",db.collection("subscriptions"),[
   {$match:{status:"active",endDate:{$gt:new Date()}}},{$group:{_id:"$user",n:{$sum:1}}},{$match:{n:{$gt:1}}}
  ]);
  await count("Credited Stripe orders with historical price or currency to review",orders,[
   {$match:{status:"credited",provider:"stripe"}},{$lookup:{from:"subscriptions",localField:"subscriptionId",foreignField:"_id",as:"sub"}},
   {$unwind:"$sub"},{$match:{$or:[{"sub.currency":{$ne:"USD"}},{$expr:{$ne:["$sub.price",{$divide:["$amount",100]}]}}]}}
  ],false);
  console.log("Open orders older than 24 hours (includes abandoned checkout)",await orders.countDocuments({status:"pending",createdAt:{$lt:new Date(Date.now()-86400000)}},{maxTimeMS:15000}));
 }catch(e){console.error("Database review failed",e.name,e.code||"");blocked=true;}
 finally{await mongoose.disconnect();}
}
console.log("Run provider test transactions separately. Configuration checks cannot prove payment delivery.");
if(blocked)process.exitCode=1;

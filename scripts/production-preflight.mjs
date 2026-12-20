import { adminKey } from "../src/lib/securityPolicy.js";
import dotenv from "dotenv";
import mongoose from "mongoose";
dotenv.config({path:".env.local",quiet:true});
dotenv.config({quiet:true});
const missing=[];
for(const key of ["MONGO_URI","JWT_SECRET","NEXT_PUBLIC_APP_URL","RAZORPAY_KEY_ID","RAZORPAY_KEY_SECRET","NEXT_PUBLIC_RAZORPAY_KEY_ID","RAZORPAY_WEBHOOK_SECRET"]){
 if(!process.env[key])missing.push(key);
}
if(process.env.JWT_SECRET && process.env.JWT_SECRET.length<32)missing.push("JWT_SECRET (use a strong secret of at least 32 characters)");
if(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_ID!==process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID)missing.push("Razorpay public/server key IDs must match");
console.log("Required environment:",missing.length?"MISSING / INVALID: "+missing.join(", "):"present");
for(const [label,keys] of [
 ["Firebase Admin",["FIREBASE_PROJECT_ID","FIREBASE_CLIENT_EMAIL","FIREBASE_PRIVATE_KEY"]],
 ["Stripe (optional)",["STRIPE_SECRET_KEY","STRIPE_WEBHOOK_SECRET"]],
 ["AI interpretation (optional)",["OPENAI_API_KEY"]],
 ["Email",["EMAIL_USER","EMAIL_PASS"]],
 ["Alerts scheduler",["CRON_SECRET"]],
 ["Cloudinary",["CLOUDINARY_CLOUD_NAME","CLOUDINARY_API_KEY","CLOUDINARY_API_SECRET"]],
]) console.log(label+": "+(keys.every(k=>process.env[k])?"present":"not fully configured"));
let blocked=missing.length>0;
if(process.argv.includes("--db")&&process.env.MONGO_URI){
 try{
  await mongoose.connect(process.env.MONGO_URI,{dbName:process.env.MONGO_DB_NAME||"irealestate",serverSelectionTimeoutMS:5000,autoIndex:false,autoCreate:false});
  const db=mongoose.connection.db;
  const hello=await db.admin().command({hello:1});
  console.log("Transaction-capable MongoDB topology:",!!(hello.setName||hello.msg==="isdbgrid"));
  if(!hello.setName&&hello.msg!=="isdbgrid")blocked=true;
  const admins=await db.collection("users").find({role:"admin",accountStatus:{$ne:"deleted"}},{projection:{_id:1,email:1,isVerified:1}}).toArray();
  const adminCount=admins.filter(a=>!a.email||!a.isVerified).length;
  const missingFactors=admins.filter(a=>!adminKey(a._id)).length;
  console.log("Administrators without authenticator configuration:",missingFactors);
  if(missingFactors||adminCount)blocked=true;
  const legacy=await db.collection("subscriptions").countDocuments({status:"active",endDate:{$gt:new Date()},$or:[{paymentId:{$exists:false}},{paymentId:null},{paymentId:""}]});
  console.log("Administrators requiring identity review:",adminCount);
  console.log("Active subscriptions without a recorded payment ID requiring reconciliation:",legacy);
  const possibleDuplicates=await db.collection("agentprofiles").aggregate([{$group:{_id:"$user",count:{$sum:1}}},{$match:{count:{$gt:1}}},{$count:"groups"}]).toArray();
  console.log("Duplicate agent-profile groups:",possibleDuplicates[0]?.groups||0);
  const collections=await db.listCollections({}, {nameOnly:true}).toArray();
  const userIndexes=await db.collection("users").indexes();
  for (const key of ["email","phone","googleId"]) {
    const ok=userIndexes.some(i=>i.unique && Object.keys(i.key).length===1 && i.key[key]===1);
    console.log("Unique "+key+" index:",ok?"present":"MISSING");
    if(!ok)blocked=true;
  }
  const challenges=collections.some(c=>c.name==="registrationchallenges")?await db.collection("registrationchallenges").indexes():[];
  const ttl=challenges.some(i=>i.key.expiresAt===1&&i.expireAfterSeconds===0);
  console.log("Registration expiry index:",ttl?"present":"MISSING");
  if(!ttl)blocked=true;
  const pending=await db.collection("users").countDocuments({email:{$type:"string"},password:{$type:"string"},isVerified:{$ne:true},googleId:null});
  console.log("Legacy password accounts requiring email recovery:",pending);
  const orderCollection=collections.some(c=>c.name==="paymentorders");
  if(orderCollection){
    const indexes=await db.collection("paymentorders").indexes();
    const paymentUnique=indexes.some(x=>x.unique&&x.key.paymentKey===1);
    console.log("Unique payment key index:",paymentUnique?"present":"MISSING");if(!paymentUnique)blocked=true;
  }else console.log("PaymentOrder collection not created yet. Build required indexes before accepting payments.");
  const securityIndexes=collections.some(c=>c.name==="securityevents")?await db.collection("securityevents").indexes():[];
  const securityTTL=securityIndexes.some(i=>i.key.expiresAt===1&&i.expireAfterSeconds===0);
  console.log("Security activity expiry index:",securityTTL?"present":"MISSING");
  if(!securityTTL)blocked=true;
  const revokedCollection=collections.some(c=>c.name==="revokedsessions");
  const revokedIndexes=revokedCollection?await db.collection("revokedsessions").indexes():[];
  const expiryIndex=revokedIndexes.some(x=>x.key.expiresAt===1&&x.expireAfterSeconds===0);
  console.log("Revoked-session expiry index:",expiryIndex?"present":"MISSING — run prepare:indexes");
  if(!expiryIndex)blocked=true;
  console.log("Read-only checks complete; no production records modified.");
 }catch(e){console.error("Database check failed:",e.name);blocked=true;}
 finally{await mongoose.disconnect();}
}else console.log("DB checks skipped. Run npm run preflight -- --db against staging first.");
console.log("Provider credentials and webhooks require separate real integration tests. Presence checks are not proof of validity.");
if(blocked)process.exitCode=1;

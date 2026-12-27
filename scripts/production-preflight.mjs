import { launchProblems, missingIndexes, schedulerProblems } from "./launch-checks.mjs";
import { adminKey } from "../src/lib/securityPolicy.js";
import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import mongoose from "mongoose";
dotenv.config({path:".env.local",quiet:true});
dotenv.config({quiet:true});
const launch=process.argv.includes("--launch");
const missing=launch?launchProblems(process.env):[];
try {
 const schedule = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url),"utf8"));
 const gaps = schedulerProblems(schedule,process.env.NESTME_EXTERNAL_CRONS);
 console.log("Scheduler declarations:",gaps.length?gaps.join("; "):"present (execution not verified)");
 if(launch)missing.push(...gaps);
} catch {
 console.log("Scheduler configuration could not be read.");
 if(launch)missing.push("Check vercel.json scheduler declarations");
}
if(launch&&!process.argv.includes("--db"))missing.push("Use --launch with --db to verify the target database");
for(const key of ["MONGO_URI","JWT_SECRET","NEXT_PUBLIC_APP_URL","RAZORPAY_KEY_ID","RAZORPAY_KEY_SECRET","NEXT_PUBLIC_RAZORPAY_KEY_ID","RAZORPAY_WEBHOOK_SECRET"]){
 if(!process.env[key]?.trim())missing.push(key);
}
if(process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length<32)missing.push("JWT_SECRET (use a strong secret of at least 32 characters)");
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
  const admins=await db.collection("users").find({role:"admin",accountStatus:{$nin:["deleted","suspended"]}},{projection:{_id:1,email:1,isVerified:1}}).toArray();
  if(launch&&!admins.length){console.error("No active administrator found");blocked=true;}
  const adminCount=admins.filter(a=>!a.email||!a.isVerified).length;
  const missingFactors=admins.filter(a=>!adminKey(a._id)).length;
  console.log("Administrators without authenticator configuration:",missingFactors);
  if(missingFactors||adminCount)blocked=true;
  const legacy=await db.collection("subscriptions").countDocuments({status:"active",endDate:{$gt:new Date()},$or:[{paymentId:{$exists:false}},{paymentId:null},{paymentId:""}]});
  console.log("Administrators requiring identity review:",adminCount);
  console.log("Active subscriptions without a recorded payment ID requiring reconciliation:",legacy);
  const possibleDuplicates=await db.collection("agentprofiles").aggregate([{$group:{_id:"$user",count:{$sum:1}}},{$match:{count:{$gt:1}}},{$count:"groups"}]).toArray();
  console.log("Duplicate agent-profile groups:",possibleDuplicates[0]?.groups||0);
  if(launch&&(legacy||possibleDuplicates[0]?.groups))blocked=true;
  const collections=await db.listCollections({}, {nameOnly:true}).toArray();
  if(launch){
    const indexes={};
    for(const name of ["paymentorders","apiratelimits","alertprofiles","savedsearches","shortlists","listingreports","notifications","sitevisits","renewaldeliveries","leads","subscriptions"]){
      indexes[name]=collections.some(c=>c.name===name)?await db.collection(name).indexes():[];
    }
    const gaps=missingIndexes(indexes);
    console.log("Launch indexes:",gaps.length?gaps.join("; "):"present");
    if(gaps.length)blocked=true;
  }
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
    const paymentUnique=indexes.some(x=>x.unique&&x.key.paymentKey===1&&Object.keys(x.key).length===1);
    console.log("Unique payment key index:",paymentUnique?"present":"MISSING");if(!paymentUnique)blocked=true;
  }else {console.log("PaymentOrder collection missing. Run prepare:indexes before accepting payments.");blocked=true;}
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

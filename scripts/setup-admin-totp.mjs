import dotenv from "dotenv";
import mongoose from "mongoose";
import { Secret } from "otpauth";
import { createInterface } from "node:readline/promises";
import { adminKey,acceptedStep } from "../src/lib/securityPolicy.js";
dotenv.config({path:".env.local",quiet:true});
dotenv.config({quiet:true});
if(!process.stdin.isTTY || !process.stdout.isTTY) throw Error("Use a private interactive terminal");
const rl=createInterface({input:process.stdin,output:process.stdout});
try {
 const email=(await rl.question("Verified admin email: ")).trim().toLowerCase();
 await mongoose.connect(process.env.MONGO_URI,{dbName:process.env.MONGO_DB_NAME||"irealestate",autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:5000});
 const admin=await mongoose.connection.db.collection("users").findOne({email,role:"admin",accountStatus:"active",isVerified:true},{projection:{_id:1}});
 if(!admin)throw Error("No active verified administrator found");
 const key="NESTME_TOTP_"+String(admin._id).toUpperCase();
 const existing=adminKey(admin._id);
 const secret=existing || new Secret({size:20}).base32;
 if(!existing)console.log("Add NestMe manually to your authenticator as a time-based account. Private setup key:",secret);
 const code=await rl.question("Enter the six-digit code from your app: ");
 if(acceptedStep(secret,code)===null)throw Error("Code did not match. Check the time on your phone.");
 if(existing)console.log("Configured authenticator verified.");
 else console.log("Verified. Save this line in .env.local and your private deployment environment. Back it up securely. Never send it in chat.\n"+key+"="+secret);
} catch(e){console.error(e.name==="Error"?e.message:"Setup failed. Check database settings.");process.exitCode=1;}
finally {rl.close();await mongoose.disconnect();}

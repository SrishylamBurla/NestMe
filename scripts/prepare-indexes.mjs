import dotenv from "dotenv";
import mongoose from "mongoose";
dotenv.config({path:".env.local",quiet:true});dotenv.config({quiet:true});
if(!process.argv.includes("--apply")){console.log("Dry run: pass --apply to create missing indexes in the configured MongoDB database. No indexes will be dropped.");process.exit(0);}
if(!process.env.MONGO_URI)throw new Error("MONGO_URI missing");
const names=["SecurityEvent","User","PaymentOrder","ApiRateLimit","RevokedSession","RegistrationChallenge","RentalFinderUsage","Property","ListingReport","AlertProfile","SavedSearch","Shortlist","SiteVisit","Subscription","Notification","RenewalDelivery","Lead"];
try{
 await mongoose.connect(process.env.MONGO_URI,{dbName:process.env.MONGO_DB_NAME||"irealestate",serverSelectionTimeoutMS:5000,autoIndex:false,autoCreate:false});
 for(const name of names){
  const {default:model}=await import("../src/models/"+name+".js");
  await model.createIndexes();
  console.log("Indexes ensured:",name);
 }
}catch(e){console.error("Index preparation failed:",e.name,e.code||"");process.exitCode=1;}
finally{await mongoose.disconnect();}

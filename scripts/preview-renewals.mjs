import dotenv from "dotenv";
import mongoose from "mongoose";
import { reminderHorizon, renewalStage } from "../src/lib/renewalTiming.js";
dotenv.config({path:".env.local",quiet:true});
dotenv.config({quiet:true});

try {
  if (!process.env.MONGO_URI) throw Error("MONGO_URI is missing");
  const dbName=process.env.MONGO_DB_NAME||"irealestate";
  await mongoose.connect(process.env.MONGO_URI,{dbName,autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:5000});
  const now=new Date();
  const db=mongoose.connection.db;
  const plans=db.collection("subscriptions");
  const filter={status:"active",endDate:{$lt:reminderHorizon(now)},
    $or:[{nextReminderAt:null},{nextReminderAt:{$lte:now}}]};
  const counts={"7d":0,"3d":0,"1d":0,expired:0};
  for await (const row of plans.find(filter,{projection:{endDate:1}}).maxTimeMS(15000)) {
    const timing=renewalStage(row.endDate,now);
    if(timing) counts[timing.stage]++;
  }
  console.log("Read-only subscription preview",dbName,now.toISOString());
  console.table(counts);
  console.log("Counts are candidate terms before account and overlap checks. No changes made.");
} catch(error) {
  console.error("Preview failed. Check MONGO_URI, database name and read access.",error.name);
  process.exitCode=1;
} finally {
  await mongoose.disconnect();
}

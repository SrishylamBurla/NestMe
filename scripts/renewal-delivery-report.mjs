import dotenv from "dotenv";
import mongoose from "mongoose";
import Delivery from "../src/models/RenewalDelivery.js";
import {enabled} from "../src/lib/renewalDeliveryRules.js";

dotenv.config({path:".env.local",quiet:true});
dotenv.config({quiet:true});
try {
  const dbName=process.env.MONGO_DB_NAME||"irealestate";
  await mongoose.connect(process.env.MONGO_URI,{dbName,autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:5000});
  const rows=await Delivery.aggregate([
    {$match:{createdAt:{$gte:new Date(Date.now()-30*86400000)}}},
    {$group:{_id:{channel:"$channel",state:"$state",reason:"$reason"},count:{$sum:1},last:{$max:"$updatedAt"}}},
    {$sort:{"_id.channel":1,"_id.state":1}},
  ]).option({maxTimeMS:10000});
  console.log("Last 30 days",dbName,"Local flags",{email:enabled("email"),push:enabled("push")});
  console.table(rows.map(({_id,count,last})=>({..._id,count,last})));
  console.log("Read only. Accepted means the provider accepted the request. Inbox or device receipt is unknown.");
} catch(error) {
  console.error("Report unavailable. Check database settings and access.",error.name);
  process.exitCode=1;
} finally {await mongoose.disconnect();}

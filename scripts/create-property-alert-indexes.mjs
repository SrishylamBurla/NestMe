import dotenv from "dotenv";
import mongoose from "mongoose";
import SavedSearch from "../src/models/SavedSearch.js";
import AlertProfile from "../src/models/AlertProfile.js";
import Shortlist from "../src/models/Shortlist.js";
import SiteVisit from "../src/models/SiteVisit.js";
import Lead from "../src/models/Lead.js";
import Property from "../src/models/Property.js";
import Notification from "../src/models/Notification.js";
dotenv.config({path:".env.local",quiet:true});
dotenv.config({path:".env",quiet:true});
const uri=process.env.MONGO_URI;
if(!uri) throw new Error("Configure MONGO_URI before creating indexes.");
try {
  await mongoose.connect(uri,{dbName:"irealestate",serverSelectionTimeoutMS:5000});
  // createIndexes adds indexes; never use syncIndexes here (it can drop unrelated indexes).
  for(const Model of [SavedSearch,AlertProfile,Notification,Shortlist,SiteVisit,Property,Lead]) {
    await Model.createIndexes();
    console.log(`Indexes ready: ${Model.modelName}`);
  }
  await mongoose.connection.collection("api_rate_windows").createIndex({expiresAt:1},{expireAfterSeconds:0});
  console.log("Rate window TTL index ready");
} finally { await mongoose.disconnect(); }

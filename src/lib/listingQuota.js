import mongoose from "mongoose";
import User from "@/models/User";
import Property from "@/models/Property";
import AgentProfile from "@/models/AgentProfile";
import Subscription from "@/models/Subscription";
import { ApiError } from "@/lib/apiProtection";
import { activeSubscriptionQuery,listingAllowed } from "@/lib/securityRules";
export async function createListingAtomically(userId,fields){
 const session=await mongoose.startSession();let property;
 try{
  await session.withTransaction(async()=>{
   const account=await User.findOneAndUpdate({_id:userId,accountStatus:{$nin:["suspended","deleted"]}},{$inc:{securityRevision:1}},{new:true,session});
   const subscription=account?.role==="agent"?await Subscription.findOne(activeSubscriptionQuery(userId)).session(session):null;
   const count=await Property.countDocuments({owner:userId}).session(session);
   if(!listingAllowed(account,subscription,count))throw new ApiError("An active agent subscription is required to post more than one property.",403);
   const agent=account.role==="agent"&&subscription?await AgentProfile.findOneAndUpdate({user:userId},{$setOnInsert:{user:userId}},{upsert:true,new:true,session}):null;
   [property]=await Property.create([{...fields,owner:userId,agent:agent?._id||null,approvalStatus:"pending"}],{session});
   await User.updateOne({_id:userId},{$set:{propertiesPosted:count+1}},{session});
   if(agent)await AgentProfile.updateOne({_id:agent._id},{$inc:{totalListings:1}},{session});
  });
  return property;
 }finally{await session.endSession();}
}

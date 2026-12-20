import mongoose from "mongoose";
import User from "@/models/User";
import Subscription from "@/models/Subscription";
import { protectedRoute,json,ApiError } from "@/lib/apiProtection";
import { activeSubscriptionQuery } from "@/lib/securityRules";
export const POST=protectedRoute(async(req,ctx,user)=>{
 const session=await mongoose.startSession();
 try{
  await session.withTransaction(async()=>{
   const account=await User.findOneAndUpdate({_id:user._id,role:{$ne:"admin"},accountStatus:{$nin:["suspended","deleted"]}},{$inc:{securityRevision:1}},{new:true,session});
   if(!account)throw new ApiError("Account unavailable",403);
   if(!await Subscription.exists(activeSubscriptionQuery(user._id)).session(session))throw new ApiError("No active subscription",404);
   await Subscription.updateMany({user:user._id,status:"active"},{$set:{status:"cancelled"}},{session});
   await User.updateOne({_id:user._id},{$set:{role:"user",agentProfileId:null,subscriptionId:null}},{session});
  });
  return json({success:true,message:"Subscription cancelled successfully.",user:{role:"user",agentProfileId:null,subscriptionId:null}});
 }finally{await session.endSession();}
},["agent","user"]);

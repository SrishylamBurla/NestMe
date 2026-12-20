import { publishEvent } from "@/lib/notificationEvents";
import Notification from "@/models/Notification";
import mongoose from "mongoose";
import User from "@/models/User";
import Subscription from "@/models/Subscription";
import { protectedRoute,json,ApiError } from "@/lib/apiProtection";
import { activeSubscriptionQuery } from "@/lib/securityRules";
export const POST=protectedRoute(async(req,ctx,user)=>{
 let notice;
 const session=await mongoose.startSession();
 try{
  await session.withTransaction(async()=>{
   const account=await User.findOneAndUpdate({_id:user._id,role:{$ne:"admin"},accountStatus:{$nin:["suspended","deleted"]}},{$inc:{securityRevision:1}},{returnDocument: "after",session});
   if(!account)throw new ApiError("Account unavailable",403);
   const active=await Subscription.exists(activeSubscriptionQuery(user._id)).session(session);
   if(!active)throw new ApiError("No active subscription",404);
   await Subscription.updateMany({user:user._id,status:"active"},{$set:{status:"cancelled"}},{session});
   await User.updateOne({_id:user._id},{$set:{role:"user",agentProfileId:null,subscriptionId:null}},{session});
   notice={user:user._id,entityId:active._id,alertKey:"cancel:"+active._id,type:"system",link:"/subscribe",
     title:"Agent plan cancelled",message:"Unlimited posting and agent dashboard access have ended. Your existing listings remain in My properties."};
   await Notification.create([notice],{session});
  });
  publishEvent(notice);
  return json({success:true,message:"Subscription cancelled successfully.",user:{role:"user",agentProfileId:null,subscriptionId:null}});
 }finally{await session.endSession();}
},["agent","user"]);

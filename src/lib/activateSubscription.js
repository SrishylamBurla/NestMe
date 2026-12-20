import { extendTerm } from "@/lib/billing";
import { publishEvent } from "@/lib/notificationEvents";
import Notification from "@/models/Notification";
import mongoose from "mongoose";
import AgentProfile from "@/models/AgentProfile";
import Subscription from "@/models/Subscription";
import User from "@/models/User";
import Property from "@/models/Property";
import PaymentOrder from "@/models/PaymentOrder";
import { ACTIVE_ACCOUNT,BASIC_PLAN,activeSubscriptionQuery } from "@/lib/securityRules";
import { ApiError } from "@/lib/apiProtection";

// This function is internal to payment verification, which obtains trusted provider results.
// A transaction serializes credit, renewal, cancellation, and listing creation on the owner document.
export async function activateSubscription(userId,orderId,externalPaymentId){
 const session=await mongoose.startSession();let result,notice;
 try{
  await session.withTransaction(async()=>{
   const user=await User.findOneAndUpdate({_id:userId,role:{$ne:"admin"},accountStatus:{$nin:["suspended","deleted"]}},{$inc:{securityRevision:1}},{returnDocument: "after",session});
   if(!ACTIVE_ACCOUNT(user))throw new ApiError("Account unavailable",403);
   const order=await PaymentOrder.findOne({_id:orderId,user:userId}).session(session);
   if(!order)throw new ApiError("Payment order not found",404);
   const paymentKey=order.provider+":"+externalPaymentId;
   if(order.status==="credited"){
    if(order.paymentKey!==paymentKey)throw new ApiError("Payment already processed",409);
    result={agent:{_id:order.agentProfileId},subscriptionId:order.subscriptionId,alreadyCredited:true};return;
   }
   if(await PaymentOrder.exists({paymentKey}).session(session))throw new ApiError("Payment already processed",409);
   const agent=await AgentProfile.findOneAndUpdate({user:userId},{$setOnInsert:{user:userId}},{upsert:true,returnDocument: "after",session,setDefaultsOnInsert:true});
   const now=new Date();
   const current=await Subscription.findOne(activeSubscriptionQuery(userId,now)).sort({endDate:-1}).session(session);
   const end=extendTerm(now,current?.endDate);
   await Subscription.updateMany({user:userId,status:"active"},{$set:{status:"expired"}},{session});
   const [subscription]=await Subscription.create([{user:userId,plan:BASIC_PLAN.plan,price:order.amount/100,currency:order.currency.toUpperCase(),provider:order.provider,startDate:now,endDate:end,status:"active",paymentId:externalPaymentId}],{session});
   await User.updateOne({_id:userId},{$set:{role:"agent",agentProfileId:agent._id,subscriptionId:subscription._id}},{session});
   await Property.updateMany({owner:userId,agent:null},{$set:{agent:agent._id}},{session});
   order.status="credited";order.paymentKey=paymentKey;order.creditedAt=now;order.subscriptionId=subscription._id;order.agentProfileId=agent._id;
   await order.save({session});
   notice={user:userId,title:current?"Agent plan renewed":"Agent plan activated",
     message:"Your unlimited listing access runs until "+end.toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})+".",
     type:"system",entityId:subscription._id,link:"/subscribe",alertKey:"billing:"+order._id};
   await Notification.create([notice],{session});
   result={agent,subscriptionId:subscription._id,alreadyCredited:false};
  });
  if(!result.alreadyCredited)publishEvent(notice);
  return result;
 }finally{await session.endSession();}
}

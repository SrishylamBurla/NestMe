import mongoose from "mongoose";
import Lead from "@/models/Lead";
import Property from "@/models/Property";
import AgentProfile from "@/models/AgentProfile";
import Subscription from "@/models/Subscription";
import Notification from "@/models/Notification";
import { readJson,rateLimit,ApiError } from "@/lib/apiProtection";
import { validObjectId,normalizeEmail,activeSubscriptionQuery } from "@/lib/securityRules";
import { publicListings } from "@/lib/discoveryRules";
import User from "@/models/User";
import { sendEmail } from "@/lib/sendEmail";
import { sendPushNotification } from "@/lib/sendPushNotification";
import { publishEvent } from "@/lib/notificationEvents";

export async function submitLead(req,user,agentId){
 const body=await readJson(req);
 if(!validObjectId(body.propertyId))throw new ApiError("Valid property ID required");
 const text=typeof body.message==="string"?body.message.trim():"";
 if(text.length>2000)throw new ApiError("Message too long");
 const phone=typeof body.phone==="string"?body.phone.trim():user.phone||"";
 if(phone.length>32||!/^\+?[\d\s()-]*$/.test(phone))throw new ApiError("Invalid phone number");
 const denied=await rateLimit("lead-create",user._id,20);if(denied)throw new ApiError("Too many enquiries. Please try later.",429);
 let lead,property,activeAgent,notification;
 const session=await mongoose.startSession();
 try{
  await session.withTransaction(async()=>{
   property=await Property.findOne({_id:body.propertyId,...publicListings,...(agentId?{agent:agentId}:{})}).session(session);
   if(!property)throw new ApiError("Property not available",404);
   if(String(property.owner)===String(user._id))throw new ApiError("You cannot enquire about your own property");
   if(await Lead.exists({property:property._id,user:user._id,createdAt:{$gte:new Date(Date.now()-60000)}}).session(session))throw new ApiError("An enquiry was recently submitted. Please wait.",409);
   activeAgent=null;
   if(property.agent){
    const profile=await AgentProfile.findById(property.agent).session(session);
    if(profile&&await Subscription.exists(activeSubscriptionQuery(profile.user)).session(session))activeAgent=profile;
   }
   // Expired subscriptions do not block enquiries to an individual owner.
   const [created]=await Lead.create([{property:property._id,agent:activeAgent?._id||null,owner:property.owner,user:user._id,name:user.name,email:normalizeEmail(user.email)||undefined,phone,message:text,status:"new"}],{session});
   lead=created;await Property.updateOne({_id:property._id},{$inc:{leadsCount:1}},{session});
   const receiver=activeAgent?.user||property.owner;
   notification={alertKey:"lead:"+lead._id,user:receiver,title:"New property enquiry",message:`New enquiry for "${property.title}"`,type:"lead-received",entityId:lead._id,link:activeAgent?`/agents/${activeAgent._id}/leads`:"/my-leads"};
   await Notification.create([notification],{session});
  });
 }finally{await session.endSession();}
 publishEvent(notification);
 try{
  const receiver=notification.user;
  const account=await User.findById(receiver).select("email fcmTokens");
  if(account?.email)await sendEmail({to:account.email,subject:"New enquiry on NestMe",html:"<p>You received a property enquiry. Sign in to NestMe to review the lead and contact details.</p>"}).catch(()=>{});
  if(account?.fcmTokens?.length)await sendPushNotification(account.fcmTokens,{title:"New property enquiry",body:"Open NestMe to review the details.",data:{url:notification.link}});

 }catch(e){console.error("Lead notification failed",e.name);}
 return lead;
}

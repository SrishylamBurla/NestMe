import Notification from "@/models/Notification";
import SiteVisit from "@/models/SiteVisit";
import "@/models/Property";
import mongoose from "mongoose";
import { visitEvent, publishEvent } from "@/lib/notificationEvents";

export async function saveVisitEvent(write, recipient, title) {
 const result = await mongoose.connection.transaction(async session => {
   const visit = await write(session);
   if (!visit) return null;
   const note = visitEvent(visit, recipient, title);
   await Notification.create([note], {session});
   return {visit, note};
 });
 if (!result) return null;
 publishEvent(result.note);
 return result.visit;
}

export async function visitList(user){
 return SiteVisit.find({$or:[{buyer:user._id},{host:user._id}]}).sort({startsAt:-1}).limit(100).populate("property","title city address listingStatus").lean();
}

export async function checkVisitReminders(now=new Date(),deadline=Infinity){
 const until=new Date(+now+24*3600000);
 const visits=await SiteVisit.find({status:"confirmed",startsAt:{$gt:now,$lte:until},reminderRevision:{$exists:false}}).sort({startsAt:1}).limit(101).lean().maxTimeMS(4000);
 let processed=0,failed=0;
 for(const v of visits.slice(0,100)){
   if(Date.now()>=deadline)return {processed,failed,more:true};
  try{
   for(const user of [v.buyer,v.host]){
    await Notification.updateOne({user,alertKey:`visit-reminder:${v._id}:${v.revision}`},{$setOnInsert:{user,alertKey:`visit-reminder:${v._id}:${v.revision}`,title:"Upcoming property visit",message:`Confirmed visit at ${new Date(v.startsAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST`,type:"system",link:"/site-visits",entityId:v._id}},{upsert:true});
   }
   await SiteVisit.updateOne({_id:v._id,revision:v.revision,status:"confirmed"},{$set:{reminderRevision:v.revision}});
   processed++;
  }catch(e){failed++;console.error("VISIT REMINDER",e.name)}
 }
 return {processed,failed,more:visits.length>100};
}

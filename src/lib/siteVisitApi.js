import Notification from "@/models/Notification";
import SiteVisit from "@/models/SiteVisit";
import "@/models/Property";
export async function notifyVisit(visit,recipient,title){
 try{await Notification.updateOne({user:recipient,alertKey:`visit:${visit._id}:${visit.revision}`},{$setOnInsert:{user:recipient,alertKey:`visit:${visit._id}:${visit.revision}`,title,message:`${new Date(visit.startsAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST · ${visit.status}`,type:"system",link:"/site-visits",entityId:visit._id,...(process.env.NESTME_PUSH_ALERTS==="true"?{pushState:"pending"}:{})}},{upsert:true})}
 catch(e){console.error("VISIT NOTIFICATION",e);}
}
export async function visitList(user){
 return SiteVisit.find({$or:[{buyer:user._id},{host:user._id}]}).sort({startsAt:-1}).limit(100).populate("property","title city address listingStatus").lean();
}

export async function checkVisitReminders(now=new Date()){
 const until=new Date(+now+24*3600000);
 const visits=await SiteVisit.find({status:"confirmed",startsAt:{$gt:now,$lte:until},reminderRevision:{$exists:false}}).sort({startsAt:1}).limit(100).lean();
 let processed=0;
 for(const v of visits){
  try{
   for(const user of [v.buyer,v.host]){
    await Notification.updateOne({user,alertKey:`visit-reminder:${v._id}:${v.revision}`},{$setOnInsert:{user,alertKey:`visit-reminder:${v._id}:${v.revision}`,title:"Upcoming property visit",message:`Confirmed visit at ${new Date(v.startsAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST`,type:"system",link:"/site-visits",entityId:v._id,...(process.env.NESTME_PUSH_ALERTS==="true"?{pushState:"pending"}:{})}},{upsert:true});
   }
   await SiteVisit.updateOne({_id:v._id,revision:v.revision,status:"confirmed"},{$set:{reminderRevision:v.revision}});
   processed++;
  }catch(e){console.error("VISIT REMINDER",e)}
 }
 return {processed};
}

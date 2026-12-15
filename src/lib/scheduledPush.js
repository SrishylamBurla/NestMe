import Notification from "@/models/Notification";
import User from "@/models/User";
import {firebaseMessaging} from "@/lib/firebaseAdmin";
import {accountActive} from "@/lib/productionRules";
export async function deliverScheduledPush(deadline=Date.now()+10000){
 if(process.env.NESTME_PUSH_ALERTS!=="true")return {enabled:false};
 const messaging=firebaseMessaging(); // fail before claiming if credentials unavailable
 let attempted=0,sent=0,failed=0,skipped=0;
 // Avoid a burst of stale alerts when restarting a paused worker.
 await Notification.updateMany({pushState:"pending",createdAt:{$lt:new Date(Date.now()-24*3600000)}},{$set:{pushState:"skipped"}});
 while(attempted<20&&Date.now()<deadline){
  const n=await Notification.findOneAndUpdate({pushState:"pending"},{$set:{pushState:"attempted",pushAttemptedAt:new Date()}},{sort:{createdAt:1},new:true}).lean();
  if(!n)break;
  attempted++;
  try{
   const user=await User.findById(n.user).select("accountStatus fcmTokens").lean();
   const tokens=accountActive(user)?[...new Set(user.fcmTokens||[])].filter(x=>typeof x==="string"&&x.length>0).slice(0,500):[];
   if(!tokens.length){skipped++;await Notification.updateOne({_id:n._id},{$set:{pushState:"skipped"}});continue;}
   const result=await messaging.sendEachForMulticast({tokens,notification:{title:n.title,body:n.message},data:{type:n.type,entityId:String(n.entityId||""),link:n.link||""},android:{notification:{channelId:"default"}}});
   const invalid=tokens.filter((_,i)=>["messaging/registration-token-not-registered","messaging/invalid-registration-token"].includes(result.responses[i]?.error?.code));
   if(invalid.length)await User.updateOne({_id:n.user},{$pull:{fcmTokens:{$in:invalid}}});
   if(result.successCount){sent++;await Notification.updateOne({_id:n._id},{$set:{pushState:"sent"}});}
   else{failed++;await Notification.updateOne({_id:n._id},{$set:{pushState:"failed"}});}
  }catch(e){failed++;console.error("SCHEDULED PUSH",e.code||e.name);await Notification.updateOne({_id:n._id},{$set:{pushState:"failed"}});}
 }
 return {enabled:true,attempted,sent,failed,skipped};
}

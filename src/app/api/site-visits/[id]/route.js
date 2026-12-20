import SiteVisit from "@/models/SiteVisit";
import Property from "@/models/Property";
import {authenticated,response,jsonBody} from "@/lib/savedSearchApi";
import {propertyIds,visitSlot,visitTransition,publicListings} from "@/lib/discoveryRules";
import {saveVisitEvent} from "@/lib/siteVisitApi";
export const dynamic="force-dynamic";
export const PATCH=authenticated(async(req,ctx,user)=>{
 const {id}=await ctx.params,body=await jsonBody(req);
 const filter={_id:propertyIds([id],1)[0],$or:[{buyer:user._id},{host:user._id}]};
 const old=await SiteVisit.findOne(filter).lean();
 if(!old)return response({message:"Visit not found"},404);
 const side=String(old.buyer)===String(user._id)?"buyer":"host";
 const status=visitTransition(old.status,body.action,side,+old.startsAt<=Date.now());
 const set={status,active:["requested","confirmed"].includes(status)};
 if(body.action==="reschedule")set.startsAt=visitSlot(body.startsAt);
 if(["confirm","reschedule"].includes(body.action)&&!await Property.exists({_id:old.property,...publicListings}))return response({message:"Property is no longer available"},409);
 try{
 const visit = await saveVisitEvent(session => SiteVisit.findOneAndUpdate(
   {...filter,revision:old.revision},
   {$set:set,$inc:{revision:1},$unset:{reminderRevision:1}},
   {returnDocument:"after",runValidators:true,session}
 ), side==="buyer"?old.host:old.buyer, "Site visit "+(body.action==="reschedule"?"rescheduled":status));
 if(!visit)return response({message:"Visit changed. Refresh and try again"},409);
 return response({visit});
 }catch(e){if(e.code===11000)return response({message:"This slot is already booked or requested"},409);throw e}
});

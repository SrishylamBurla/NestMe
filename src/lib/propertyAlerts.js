import { randomUUID } from "node:crypto";
import Property from "@/models/Property";
import SavedProperty from "@/models/SavedProperty";
import SavedSearch from "@/models/SavedSearch";
import AlertProfile from "@/models/AlertProfile";
import Notification from "@/models/Notification";
import { buildPropertyMapQuery } from "@/lib/propertyMapQuery";
import { MAX_TRACKED, detectChanges, snapshot } from "@/lib/savedSearchCriteria";

const fields="_id title listingType propertyType priceLabel priceValue city state address location beds baths areaSqFt images.url updatedAt";
const money=n=>`₹${Number(n).toLocaleString("en-IN")}`;
export function matchSearch(criteria, limit=MAX_TRACKED+1) {
  const {query,sort}=buildPropertyMapQuery(new URLSearchParams(criteria));
  return Property.find(query).select(fields).sort(sort).limit(limit).lean().maxTimeMS(3000);
}
export async function ensureAlertProfile(user) {
  try { return await AlertProfile.findOneAndUpdate({user},{$setOnInsert:{user,nextCheckAt:new Date()}},{upsert:true,new:true,setDefaultsOnInsert:true}); }
  catch(e) { if(e.code===11000) return AlertProfile.findOne({user}); throw e; }
}
async function emit(user, events, searchName) {
  if(!events.length) return;
  const operations=events.map(event=>{
    const p=event.property;
    const title=event.kind==="drop"?"Property price dropped":"New property matches your search";
    const message=event.kind==="drop"?`${p.title}: ${money(event.oldPrice)} → ${money(event.price)}`:`${p.title} matches ${searchName}.`;
    // A unique key makes repeated scans/retries idempotent. Keep the existing system type for mobile compatibility.
    return {updateOne:{filter:{user,alertKey:event.key},update:{$setOnInsert:{user,alertKey:event.key,title,message,type:"system",entityId:p._id,link:`/properties/${p._id}`,isRead:false,priority:"medium",createdAt:new Date(),...(process.env.NESTME_PUSH_ALERTS==="true"?{pushState:"pending"}:{})}},upsert:true}};
  });
  try { await Notification.bulkWrite(operations,{ordered:false}); }
  catch(e) { if(!e.writeErrors?.length || e.writeErrors.some(err=>err.code!==11000)) throw e; }
}
export async function checkAlerts({user=null,manual=false}={}) {
  const now=new Date(), token=randomUUID();
  const unlocked={$or:[{lockUntil:{$exists:false}},{lockUntil:null},{lockUntil:{$lte:now}}]};
  const filter={...unlocked,...(user?{user}:{}),...(manual?{$and:[{$or:[{lastCheckedAt:{$exists:false}},{lastCheckedAt:null},{lastCheckedAt:{$lte:new Date(now.getTime()-60000)}}]}]}:{nextCheckAt:{$lte:now}})};
  const profile=await AlertProfile.findOneAndUpdate(filter,{$set:{lockToken:token,lockUntil:new Date(now.getTime()+120000)}},{new:true,sort:{nextCheckAt:1}}).lean();
  if(!profile) return {checked:false};
  let completed=false;
  try {
    const searches=await SavedSearch.find({user:profile.user,alertsEnabled:true}).select("+snapshot +initialized").sort({_id:1}).limit(10).lean();
    for(const search of searches) {
      const properties=await matchSearch(search.criteria);
      const where={_id:search._id,user:profile.user,revision:search.revision,alertsEnabled:true};
      if(properties.length>MAX_TRACKED) {
        await SavedSearch.updateOne(where,{$set:{trackingStatus:"too-broad",lastCheckedAt:new Date(),initialized:false,snapshot:[]}});
        continue;
      }
      if(!await SavedSearch.exists(where)) continue;
      await emit(profile.user,detectChanges(search.snapshot,properties,{baseline:!search.initialized}),search.name);
      await SavedSearch.updateOne(where,{$set:{snapshot:snapshot(properties),initialized:true,trackingStatus:"ready",lastCheckedAt:new Date()}});
    }
    if(profile.favoriteAlerts) {
      const favorites=await SavedProperty.find({user:profile.user}).select("property").sort({_id:1}).limit(MAX_TRACKED+1).lean();
      const where={_id:profile._id,lockToken:token,revision:profile.revision,favoriteAlerts:true};
      if(favorites.length>MAX_TRACKED) {
        await AlertProfile.updateOne(where,{$set:{favoriteStatus:"too-broad",favoriteInitialized:false,favoriteSnapshot:[]}});
      } else {
        const properties=await Property.find({_id:{$in:favorites.map(f=>f.property)},approvalStatus:"approved",listingStatus:"available"}).select(fields).lean().maxTimeMS(3000);
        if(await AlertProfile.exists(where)) {
          await emit(profile.user,detectChanges(profile.favoriteSnapshot,properties,{baseline:!profile.favoriteInitialized,newMatches:false}),"Favourites");
          await AlertProfile.updateOne(where,{$set:{favoriteSnapshot:snapshot(properties),favoriteInitialized:true,favoriteStatus:"ready"}});
        }
      }
    }
    completed=true;
    return {checked:true};
  } finally {
    await AlertProfile.updateOne({_id:profile._id,lockToken:token},{
      $set:{nextCheckAt:new Date(Date.now()+(completed?3600000:300000)),...(completed?{lastCheckedAt:new Date()}: {})},
      $unset:{lockToken:1,lockUntil:1},
    });
  }
}

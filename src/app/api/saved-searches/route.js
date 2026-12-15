import SavedSearch from "@/models/SavedSearch";
import { authenticated,response,jsonBody,publicSearch } from "@/lib/savedSearchApi";
import { normalizeSavedCriteria,normalizeSearchName,MAX_SEARCHES,SearchInputError,MAX_TRACKED,snapshot } from "@/lib/savedSearchCriteria";
import { ensureAlertProfile,matchSearch } from "@/lib/propertyAlerts";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const GET=authenticated(async(req,ctx,user)=>{
  const searches=await SavedSearch.find({user:user._id}).sort({createdAt:-1}).limit(MAX_SEARCHES).lean();
  return response({searches});
});
export const POST=authenticated(async(req,ctx,user)=>{
  const body=await jsonBody(req), criteria=normalizeSavedCriteria(body.criteria), name=normalizeSearchName(body.name);
  if(body.alertsEnabled!==undefined&&typeof body.alertsEnabled!=="boolean") throw new SearchInputError("Invalid alertsEnabled");
  const existing=await SavedSearch.find({user:user._id}).select("slot").limit(MAX_SEARCHES).lean();
  if(existing.length>=MAX_SEARCHES) return response({message:"Save up to 10 searches."},409);
  const alertsEnabled=body.alertsEnabled===true;
  await ensureAlertProfile(user._id);
  const properties=alertsEnabled?await matchSearch(criteria):[];
  const broad=properties.length>MAX_TRACKED;
  const occupied=new Set(existing.map(s=>s.slot));
  for(let slot=0;slot<MAX_SEARCHES;slot++){
    if(occupied.has(slot))continue;
    try{
      const search=await SavedSearch.create({user:user._id,slot,name,criteria,alertsEnabled,initialized:alertsEnabled&&!broad,snapshot:alertsEnabled&&!broad?snapshot(properties):[],trackingStatus:broad?"too-broad":"ready",lastCheckedAt:alertsEnabled?new Date():undefined});
      return response({search:publicSearch(search)},201);
    }catch(e){if(e.code!==11000)throw e;}
  }
  return response({message:"Save up to 10 searches."},409);
});

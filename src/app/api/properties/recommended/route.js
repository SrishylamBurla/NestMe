import SavedSearch from "@/models/SavedSearch";
import { protectedRoute, json, rateLimit } from "@/lib/apiProtection";
import { matchSearch } from "@/lib/propertyAlerts";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const GET=protectedRoute(async(_req,_ctx,user)=>{
  const denied=await rateLimit("saved-recommendations",user._id,60,60);if(denied)return denied;
  const searches=await SavedSearch.find({user:user._id}).sort({createdAt:-1}).limit(10).lean().maxTimeMS(8000);
  const lists=await Promise.all(searches.map(async s=>({name:s.name,properties:await matchSearch(s.criteria,12)})));
  const seen=new Map();
  for(let i=0;i<12;i++) for(const list of lists) {
    const p=list.properties[i];
    if(p&&!seen.has(String(p._id))) seen.set(String(p._id),{...p,matchedSearch:list.name});
  }
  return json({properties:[...seen.values()].slice(0,24)});
});

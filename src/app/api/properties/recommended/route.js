import SavedSearch from "@/models/SavedSearch";
import { authenticated,response } from "@/lib/savedSearchApi";
import { matchSearch } from "@/lib/propertyAlerts";
export const dynamic="force-dynamic";
export const GET=authenticated(async(req,ctx,user)=>{
  const searches=await SavedSearch.find({user:user._id}).sort({createdAt:-1}).limit(10).lean();
  const lists=await Promise.all(searches.map(async s=>({name:s.name,properties:await matchSearch(s.criteria,12)})));
  const seen=new Map();
  for(let i=0;i<12;i++) for(const list of lists) {
    const p=list.properties[i];
    if(p&&!seen.has(String(p._id))) seen.set(String(p._id),{...p,matchedSearch:list.name});
  }
  return response({properties:[...seen.values()].slice(0,24)});
});

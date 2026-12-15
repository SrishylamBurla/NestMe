import Property from "@/models/Property";
import {publicListings,listingFields} from "@/lib/discoveryRules";
export async function visibleProperties(ids) {
 const docs=await Property.find({...publicListings,_id:{$in:ids}}).select(listingFields).lean().maxTimeMS(8000);
 const byId=new Map(docs.map(p=>[String(p._id),{...p,images:(p.images||[]).slice(0,1)}]));
 return ids.map(id=>byId.get(String(id))).filter(Boolean);
}

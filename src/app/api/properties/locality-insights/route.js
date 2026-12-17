import { rateLimit, clientKey } from "@/lib/apiProtection";
import connectDB from "@/lib/db";
import Property from "@/models/Property";
import {response} from "@/lib/savedSearchApi";
import {publicListings,summarizePrices} from "@/lib/discoveryRules";
import {parsePriceLabel} from "@/lib/propertyValidation";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req){
 const p=new URL(req.url).searchParams,city=(p.get("city")||"").trim(),state=(p.get("state")||"").trim(),locality=(p.get("locality")||"").trim(),type=p.get("listingType")||"sale",kind=p.get("propertyType")||"apartment";
 if(!city||city.length>100||state.length>100||locality.length>100||!["sale","rent","lease"].includes(type)||!["apartment","villa","plot","commercial"].includes(kind))return response({message:"Choose a city, purpose and property type"},400);
 const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 const exact=s=>new RegExp("^"+escape(s)+"$","i");
 const filter={...publicListings,city:exact(city),listingType:type,propertyType:kind,...(state?{state:exact(state)}:{}),...(locality?{address:new RegExp(escape(locality),"i")}:{})};
 try{const denied=await rateLimit("legacy-locality-insights",clientKey(req),120,60);if(denied)return denied;await connectDB();
 const [docs,total]=await Promise.all([Property.find(filter).select("priceValue priceLabel areaSqFt").sort({_id:-1}).limit(1000).lean().maxTimeMS(8000),Property.countDocuments(filter).maxTimeMS(8000)]);
 const valid=docs.map(p=>{const parsed=parsePriceLabel(p.priceLabel);return parsed!==null&&Math.abs(parsed-p.priceValue)>0.01?{...p,priceValue:null}:p});
 return response({city,state,locality,listingType:type,propertyType:kind,total,sample:summarizePrices(valid),truncated:total>docs.length,asOf:new Date().toISOString(),source:"Current approved available NestMe listings; asking prices, not transactions or valuations."});
 }catch(e){console.error("LOCALITY",e);return response({message:"Unable to load listing statistics"},500)}
}

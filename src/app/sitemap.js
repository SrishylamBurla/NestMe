import connectDB from "@/lib/db";
import Property from "@/models/Property";
import {siteUrl} from "@/lib/seo";
export const dynamic="force-dynamic";
export default async function sitemap(){
 const base=siteUrl();
 const pages=["","/explore","/search","/about","/locality-insights","/privacy-policy"].map(path=>({url:base+path}));
 try{await connectDB();const listings=await Property.find({approvalStatus:"approved",listingStatus:"available"}).select("_id updatedAt").sort({_id:1}).limit(45000).lean().maxTimeMS(8000);return [...pages,...listings.map(p=>({url:`${base}/properties/${p._id}`,lastModified:p.updatedAt}))];}
 catch(e){console.error("SITEMAP",e.message);throw e;}
}

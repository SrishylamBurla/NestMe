import connectDB from "@/lib/db";
import Property from "@/models/Property";
import {propertyMeta,siteUrl,safeJsonLd,cleanText} from "@/lib/seo";
import {cache} from "react";
const getListing=cache(async id=>{
 if(!/^[a-f0-9]{24}$/i.test(id))return null;
 try{await connectDB();return await Property.findOne({_id:id,approvalStatus:"approved",listingStatus:"available"}).select("title description city state address propertyType listingType priceValue approvalStatus listingStatus images.url").lean().maxTimeMS(4000);}catch(e){console.error("PROPERTY SEO",e.message);return null;}
});
export async function generateMetadata({params}){return propertyMeta(await getListing((await params).id));}
export default async function Layout({children,params}){
 const listing=await getListing((await params).id);
 const url=listing?`${siteUrl()}/properties/${listing._id}`:null;
 return <>{listing&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd({"@context":"https://schema.org","@type":"RealEstateListing",url,name:cleanText(listing.title,120),description:cleanText(listing.description,500),mainEntity:{"@type":"Place",address:{"@type":"PostalAddress",addressLocality:listing.city,addressRegion:listing.state,addressCountry:"IN"}}})}}/>}{children}</>;
}

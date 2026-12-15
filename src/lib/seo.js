export const siteUrl=()=>{
 try{const u=new URL(process.env.NEXT_PUBLIC_SITE_URL||"https://nestme.in");return u.protocol==="https:"?u.origin:"https://nestme.in";}catch{return "https://nestme.in";}
};
export const cleanText=(v,max=160)=>String(v??"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,max);
export function propertyMeta(p,base=siteUrl()){
 if(!p||p.approvalStatus!=="approved"||p.listingStatus!=="available")return {title:"Property unavailable",robots:{index:false,follow:false}};
 const title=cleanText([p.title,p.city].filter(Boolean).join(" · "),90);
 const description=cleanText(p.description)||cleanText(`${p.propertyType} for ${p.listingType} in ${p.city}. Explore photos, specifications and location on NestMe.`);
 const url=`${base}/properties/${p._id}`;
 const image=p.images?.[0]?.url;
 const images=typeof image==="string"&&image.startsWith("https://res.cloudinary.com/")?[image]:[];
 return {title,description,alternates:{canonical:url},openGraph:{type:"website",title,description,url,images},twitter:{card:images.length?"summary_large_image":"summary",title,description,images}};
}
export const safeJsonLd=value=>JSON.stringify(value).replace(/</g,"\\u003c");

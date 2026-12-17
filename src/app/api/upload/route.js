import cloudinary from "@/lib/cloudinary";
import { protectedRoute,json,rateLimit } from "@/lib/apiProtection";
const allowed=new Set(["image/jpeg","image/png","image/webp","application/pdf"]);
export const POST=protectedRoute(async(req,ctx,user)=>{
 const denied=await rateLimit("support-upload",user._id,15);if(denied)return denied;
 if(Number(req.headers.get("content-length")||0)>6*1024*1024)return json({message:"File too large"},413);
 const file=(await req.formData()).get("file");
 if(!file||typeof file==="string"||!allowed.has(file.type)||file.size<1||file.size>5*1024*1024)return json({message:"Upload JPG, PNG, WebP or PDF (max 5 MB)."},400);
 const result=await new Promise(async(resolve,reject)=>{
  try{const buffer=Buffer.from(await file.arrayBuffer());cloudinary.uploader.upload_stream({folder:"NestMe/support",resource_type:file.type==="application/pdf"?"raw":"image"},(e,r)=>e?reject(e):resolve(r)).end(buffer);}catch(e){reject(e);}
 });
 return json({url:result.secure_url});
});

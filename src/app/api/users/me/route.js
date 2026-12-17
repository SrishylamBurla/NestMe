import { protectedRoute,json,readJson } from "@/lib/apiProtection";
import { normalizeEmail } from "@/lib/securityRules";
export const PUT=protectedRoute(async(req,ctx,user)=>{
 const {name,email,phone}=await readJson(req);
 if(email!==undefined&&normalizeEmail(email)!==normalizeEmail(user.email)) return json({message:"Email changes require verified account recovery. Contact NestMe support."},400);
 if(phone!==undefined&&String(phone||"").replace(/\D/g,"").slice(-10)!==String(user.phone||""))return json({message:"Phone changes require identity verification. Contact NestMe support."},400);
 if(typeof name!=="string"||!name.trim()||name.trim().length>100)return json({message:"Enter a valid name"},400);
 user.name=name.trim();await user.save();
 return json({message:"Profile updated"});
});

import { createHmac } from "node:crypto";
import User from "@/models/User";
import { authResponse } from "@/lib/authResponses";
import { normalizeEmail } from "@/lib/securityRules";
import { readJson,json,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
export async function POST(req){
 try{
  const body=await readJson(req),email=normalizeEmail(body.email),otp=body.otp;
  if(!email||typeof otp!=="string"||!/^\d{6}$/.test(otp))return json({message:"Invalid or expired OTP"},400);
  const denied=await rateLimit("verify-otp-ip",clientKey(req),80,900)||await rateLimit("verify-otp",email,5,900);if(denied)return denied;
  if(!process.env.JWT_SECRET)throw new Error("JWT secret missing");
  const hash=createHmac("sha256",process.env.JWT_SECRET).update(email+":"+otp).digest("hex");
  const user=await User.findOneAndUpdate({email,isVerified:true,accountStatus:{$nin:["suspended","deleted"]},emailVerificationOTP:hash,emailVerificationExpiry:{$gt:new Date()}},{$set:{isVerified:true},$unset:{emailVerificationOTP:1,emailVerificationExpiry:1}},{returnDocument: "after"});
  if(!user)return json({message:"Invalid or expired OTP"},400);
  return await authResponse(user,200,req,"email code");
 }catch(e){return apiFailure(e);}
}

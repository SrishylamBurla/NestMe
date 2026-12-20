import { notify, event } from "@/lib/securityEvents";
import { clearRecovery } from "@/lib/enrollment";
import bcrypt from "bcryptjs";
import User from "@/models/User";
import { digest,validPassword } from "@/lib/securityRules";
import { readJson,json,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
export async function POST(req,{params}){
 try{
  const {token}=await params;const {password}=await readJson(req);
  if(!/^[a-f0-9]{64}$/.test(token)||!validPassword(password))return json({message:"Invalid reset link or password (8 characters minimum)."},400);
  const denied=await rateLimit("reset-verify",clientKey(req),20,900);if(denied)return denied;
  const user=await User.findOneAndUpdate({resetToken:digest(token),resetTokenExpiry:{$gt:new Date()},accountStatus:{$nin:["suspended","deleted"]}},{$set:{password:await bcrypt.hash(password,12),isVerified:true},$unset:clearRecovery,$inc:{sessionVersion:1}},{returnDocument: "after"});
  if(!user)return json({message:"Invalid or expired token"},400);
  await event(user,"password reset",req);
  await notify(user,"Password reset","Your NestMe password was reset.");
  return json({message:"Password reset successful"});
 }catch(e){return apiFailure(e);}
}

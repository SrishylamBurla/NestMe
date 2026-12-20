import { clearRecovery } from "@/lib/enrollment";
import bcrypt from "bcryptjs";
import { protectedRoute,readJson,json,rateLimit } from "@/lib/apiProtection";
import { validPassword } from "@/lib/securityRules";
import { createSession,sessionCookie } from "@/lib/sessionIdentity";
import User from "@/models/User";
export const PUT=protectedRoute(async(req,ctx,user)=>{
 const {oldPassword,newPassword}=await readJson(req);
 if(typeof oldPassword!=="string"||Buffer.byteLength(oldPassword)>72||!validPassword(newPassword))return json({message:"Enter a valid new password (8 characters minimum)."},400);
 const denied=await rateLimit("change-password",user._id,8,900);if(denied)return denied;
 if(!user.password||!await bcrypt.compare(oldPassword,user.password))return json({message:"Incorrect current password"},400);
 const updated=await User.findOneAndUpdate({_id:user._id,password:user.password},{$set:{password:await bcrypt.hash(newPassword,12)},$unset:clearRecovery,$inc:{sessionVersion:1}},{returnDocument: "after"});
 if(!updated)return json({message:"Password changed. Sign in again."},409);
 const token=createSession(updated);
 return sessionCookie(json({message:"Password updated",token}),token);
});

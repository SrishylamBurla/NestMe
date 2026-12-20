import { clearRecovery } from "@/lib/enrollment";
import bcrypt from "bcryptjs";
import { protectedRoute,readJson,json,rateLimit } from "@/lib/apiProtection";
import { validPassword } from "@/lib/securityRules";
import { createSession,sessionCookie } from "@/lib/sessionIdentity";
import User from "@/models/User";
export const PUT=protectedRoute(async(req,ctx,user)=>{
 const {password,confirmPassword}=await readJson(req);
 if(!validPassword(password)||password!==confirmPassword)return json({message:"Passwords must match and contain at least 8 characters."},400);
 const denied=await rateLimit("set-password",user._id,8,900);if(denied)return denied;
 if(!user.email || !user.isVerified)return json({message:"A verified email is required to set a password."},403);
 if(user.password)return json({message:"Password already exists. Use Change Password."},400);
 const updated=await User.findOneAndUpdate({_id:user._id,password:null},{$set:{password:await bcrypt.hash(password,12)},$unset:clearRecovery,$inc:{sessionVersion:1}},{returnDocument: "after"});
 if(!updated)return json({message:"Password already exists"},409);
 const token=createSession(updated);
 return sessionCookie(json({success:true,message:"Password created successfully.",token}),token);
});

import { event } from "@/lib/securityEvents";
import { needsEmailRecovery } from "@/lib/enrollment";
import bcrypt from "bcryptjs";
import User from "@/models/User";
import { authResponse } from "@/lib/authResponses";
import { readJson,json,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
import { normalizeEmail,ACTIVE_ACCOUNT } from "@/lib/securityRules";
export async function POST(req) {
  try{
    const {email:rawEmail,password}=await readJson(req);
    const email=normalizeEmail(rawEmail);
    if(!email||typeof password!=="string"||Buffer.byteLength(password,"utf8")>72)return json({message:"Invalid credentials"},401);
    const denied=await rateLimit("login-ip",clientKey(req),80,900)||await rateLimit("login-account",email,10,900);if(denied)return denied;
    const user=await User.findOne({email});
    if(!ACTIVE_ACCOUNT(user)||!user.password||!await bcrypt.compare(password,user.password)){
      if(user)await event(user,"failed password",req);
      return json({message:"Invalid credentials"},401);
    }
    if(needsEmailRecovery(user))return json({code:"EMAIL_RECOVERY_REQUIRED",message:"Confirm your email by choosing Forgot password and setting a new password."},403);
    return await authResponse(user,200,req);
  }catch(e){return apiFailure(e);}
}

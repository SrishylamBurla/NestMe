import { readJson,apiFailure,rateLimit,clientKey,ApiError } from "@/lib/apiProtection";
import { authResponse } from "@/lib/authResponses";
import { consumeCode } from "@/lib/adminFactor";
import { factorVersion } from "@/lib/securityPolicy";
import { digest } from "@/lib/securityRules";
import SecurityEvent from "@/models/SecurityEvent";
import User from "@/models/User";

export async function POST(req) {
  try {
    const {challenge,code}=await readJson(req,1024);
    const invalid=new ApiError("Verification expired. Sign in again.",401);
    if(typeof challenge!=="string"||!/^[a-f0-9]{64}$/.test(challenge))throw invalid;
    const blocked=await rateLimit("admin-check-ip",clientKey(req),40,900);
    if(blocked)return blocked;
    const filter={_id:digest(challenge),kind:"challenge",until:{$gt:new Date()}};
    const pending=await SecurityEvent.findOne(filter).lean();
    if(!pending)throw invalid;
    const denied=await rateLimit("admin-check",pending.user,8,300);
    if(denied)return denied;
    const user=await User.findOne({_id:pending.user,role:"admin",isVerified:true,accountStatus:"active"});
    if(!user || pending.version!==(user.sessionVersion||0) || pending.detail!==factorVersion(user._id))throw invalid;
    await consumeCode(req,user,code);
    if(!await SecurityEvent.findOneAndDelete({...filter,until:{$gt:new Date()}}))throw invalid;
    return await authResponse(user,200,req,pending.method,pending.detail);
  } catch(e){return apiFailure(e);}
}

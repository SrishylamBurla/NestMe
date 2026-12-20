import { challengeAdmin } from "@/lib/adminFactor";
import { recordLogin } from "@/lib/securityEvents";
import { json } from "@/lib/apiProtection";
import { createSession,sessionCookie } from "@/lib/sessionIdentity";
import { ACTIVE_ACCOUNT } from "@/lib/securityRules";
import Subscription from "@/models/Subscription";
import AgentProfile from "@/models/AgentProfile";
import { activeSubscriptionQuery } from "@/lib/securityRules";
export async function authResponse(user,status=200,req,method="password",factor) {
  if(!ACTIVE_ACCOUNT(user))return json({message:"Account unavailable"},403);
  if(user.role==="admin"&&!factor)return json(await challengeAdmin(req,user,method),403);
  const active=user.role==="agent"&&await Subscription.exists(activeSubscriptionQuery(user._id));
  const profile=active?await AgentProfile.findOne({user:user._id}).select("_id"):null;
  const role=user.role==="agent"&&!active?"user":user.role;
  const data={_id:user._id,id:user._id,name:user.name,email:user.email,phone:user.phone,avatar:user.avatar,role,agentProfileId:profile?._id||null,loginProvider:user.loginProvider,hasPassword:!!user.password};
  const token=createSession(user,factor);
  return recordLogin(req,user,token,sessionCookie(json({...data,success:true,token,user:data},status),token),method);
}

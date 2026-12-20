import { randomBytes } from "node:crypto";
import { adminKey, acceptedStep, factorVersion } from "./securityPolicy.js";
import { digest } from "./securityRules.js";
import { event } from "./securityEvents.js";
import { ApiError } from "./requestSecurity.js";

export async function challengeAdmin(req,user,method) {
  if (!adminKey(user._id) || !user.isVerified || !user.email)
    throw new ApiError("Administrator authenticator setup is required. Contact the site operator.",503);
  const challenge = randomBytes(32).toString("hex");
  const until = new Date(Date.now()+300000);
  await event(user,"challenge",req,{_id:digest(challenge),method,until,expiresAt:until,detail:factorVersion(user._id)});
  return {challenge,code:"ADMIN_TOTP",message:"Enter the code from your authenticator on the sign-in page."};
}

export async function consumeCode(req,user,code) {
  const step = acceptedStep(adminKey(user._id),code);
  if(step!==null) {
    try {
      await event(user,"factor",req,{_id:digest("factor:"+user._id+":"+step),expiresAt:new Date(Date.now()+180000)});
      return;
    } catch(e) { if(e.code!==11000)throw e; }
  }
  await event(user,"failed verification",req);
  throw new ApiError("Use a fresh code from your authenticator.",401);
}

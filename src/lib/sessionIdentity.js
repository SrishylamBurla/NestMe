import { factorVersion } from "./securityPolicy.js";
import { needsEmailRecovery } from "./enrollment.js";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { ACTIVE_ACCOUNT,validObjectId } from "./securityRules.js";
export function sessionClaims(token) {
  if(typeof token!=="string"||!token||token.length>8192||!process.env.JWT_SECRET)return null;
  try {
    const decoded=jwt.verify(token,process.env.JWT_SECRET,{algorithms:["HS256"]});
    if(!decoded||!validObjectId(decoded.id)||!Number.isSafeInteger(decoded.exp)||(decoded.v!==undefined&&(!Number.isSafeInteger(decoded.v)||decoded.v<0)))return null;
    return decoded;
  }catch{return null;}
}
export function validSession(user,claims) {
  if(user?.role==="admin" && (!claims?.factor || claims.factor!==factorVersion(user._id) || !user.isVerified))return false;
  return ACTIVE_ACCOUNT(user)&&!needsEmailRecovery(user)&&!!claims&&String(user._id)===claims.id&&Number(user.sessionVersion||0)===Number(claims.v||0);
}
export function createSession(user, factor) {
  if(user.role==="admin" && (!factor || factor!==factorVersion(user._id)))throw new Error("Administrator verification required");
  if(!process.env.JWT_SECRET)throw new Error("JWT_SECRET missing");
  return jwt.sign({id:String(user._id),role:user.role,factor:user.role==="admin"?factor:undefined,v:user.sessionVersion||0},process.env.JWT_SECRET,{algorithm:"HS256",expiresIn:user.role==="admin"?"30m":"7d",jwtid:randomUUID()});
}
function sessionCookieOptions() {
  return {httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/"};
}
export function sessionCookie(response,token) {
  response.cookies.set("token",token,{...sessionCookieOptions(),maxAge:sessionClaims(token)?.role==="admin"?1800:604800});
  return response;
}
export function clearSessionCookie(response) {
  response.cookies.set("token","",{...sessionCookieOptions(),maxAge:0,expires:new Date(0)});
  return response;
}

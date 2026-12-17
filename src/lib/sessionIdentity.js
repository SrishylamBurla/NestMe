import jwt from "jsonwebtoken";
import { ACTIVE_ACCOUNT,validObjectId } from "./securityRules.js";
export function sessionClaims(token) {
  if(!token||!process.env.JWT_SECRET)return null;
  try {
    const decoded=jwt.verify(token,process.env.JWT_SECRET,{algorithms:["HS256"]});
    if(!decoded||!validObjectId(decoded.id))return null;
    return decoded;
  }catch{return null;}
}
export function validSession(user,claims) {
  return ACTIVE_ACCOUNT(user)&&!!claims&&String(user._id)===claims.id&&Number(user.sessionVersion||0)===Number(claims.v||0);
}
export function createSession(user) {
  if(!process.env.JWT_SECRET)throw new Error("JWT_SECRET missing");
  return jwt.sign({id:String(user._id),role:user.role,v:user.sessionVersion||0},process.env.JWT_SECRET,{algorithm:"HS256",expiresIn:"7d"});
}
function sessionCookieOptions() {
  return {httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/"};
}
export function sessionCookie(response,token) {
  response.cookies.set("token",token,{...sessionCookieOptions(),maxAge:604800});
  return response;
}
export function clearSessionCookie(response) {
  response.cookies.set("token","",{...sessionCookieOptions(),maxAge:0,expires:new Date(0)});
  return response;
}

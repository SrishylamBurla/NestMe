import { randomUUID } from "node:crypto";
import SecurityEvent from "../models/SecurityEvent.js";
import { deviceLabel, auditPath } from "./securityPolicy.js";
import { digest } from "./securityRules.js";
import { sessionClaims } from "./sessionIdentity.js";
import { sendEmail } from "./sendEmail.js";

export function event(user, kind, req, extra = {}) {
  return SecurityEvent.create({
    _id: randomUUID(), user: user._id, kind, device: deviceLabel(req.headers.get("user-agent") || ""),
    version: user.sessionVersion || 0, expiresAt: new Date(Date.now()+30*86400000), ...extra,
  });
}

export async function notify(user, subject, description) {
  if (!user.email || !user.isVerified) return;
  try {
    await sendEmail({to:user.email, subject:"NestMe • " + subject,
      html:"<h2>"+subject+"</h2><p>"+description+"</p><p>If this was unexpected, open NestMe directly, change your password and review your sessions under Profile → Security centre.</p>"});
  } catch { console.warn("Security email delivery failed"); }
}

export async function recordLogin(req, user, token, response, method) {
  const claims = sessionClaims(token);
  const value = req.cookies?.get("nm_device")?.value;
  const marker = /^[a-f0-9-]{36}$/.test(value || "") ? value : randomUUID();
  const deviceKey = digest(String(user._id) + ":" + marker);
  const known = await SecurityEvent.exists({user:user._id,kind:"session",deviceKey,expiresAt:{$gt:new Date()}});
  const entry = await event(user,"session",req,{_id:digest(token),deviceKey,method,lastSeen:new Date(),until:new Date(claims.exp*1000)});
  response.cookies.set("nm_device",marker,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:2592000});
  if (!known && !["rotation","registration"].includes(method))
    await notify(user,"New sign-in","NestMe was opened from an unrecognized browser or app ("+entry.device+") at "+new Date().toUTCString()+".");
  return response;
}

export async function activity(req,user,token,claims) {
  const key = digest(token);
  const entry = await SecurityEvent.findById(key).select("lastSeen endedAt").lean();
  if (entry?.endedAt) return false;
  if (!entry) {
    // Old sessions first appear here on their next authenticated request.
    try {
      await event(user,"session",req,{_id:key,lastSeen:new Date(),method:"legacy",until:new Date(claims.exp*1000),
        createdAt:claims.iat ? new Date(claims.iat*1000) : new Date()});
    } catch(e) { if(e.code!==11000) throw e; }
  } else if (Date.now()-entry.lastSeen.getTime()>300000) {
    await SecurityEvent.updateOne({_id:key,endedAt:null},{$set:{lastSeen:new Date()}});
  }
  if (user.role==="admin" && !["GET","HEAD","OPTIONS"].includes(req.method))
    await event(user,"admin request",req,{detail:req.method+" "+auditPath(new URL(req.url).pathname)});
  return true;
}

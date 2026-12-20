import { digest, normalizeEmail } from "./securityRules.js";
import { renewalStage } from "./renewalTiming.js";
import { escapeHtml } from "./emailSecurity.js";

export function enabled(channel, env=process.env) {
  return env[channel==="email"?"NESTME_RENEWAL_EMAIL":"NESTME_RENEWAL_PUSH"]==="true";
}

export function recipients(owner,channel) {
  if (!owner || (owner.accountStatus && owner.accountStatus!=="active")) return [];
  if (channel==="email") {
    const email=normalizeEmail(owner.email);
    return owner.isVerified && owner.emailSubscribed!==false && email && !/[,;<>:"\\]/.test(email) ? [email] : [];
  }
  return [...new Set((owner.fcmTokens||[]).filter(t=>typeof t==="string" && t.length && !/\s/.test(t)))];
}

export function jobsFor(owner,plan,timing,now,env=process.env) {
  if (timing.stage==="expired" && +now-Number(plan.endDate)>3*86400000) return [];
  return ["email","push"].filter(channel=>enabled(channel,env)).flatMap(channel=>
    recipients(owner,channel).map(value=>{
      const recipientHash=digest(value);
      return {_id:digest([plan._id,+plan.endDate,timing.stage,channel,recipientHash].join("|")),
        plan:plan._id,user:plan.user,endDate:plan.endDate,stage:timing.stage,
        channel,recipientHash,dueAt:now,state:"queued",attempts:0};
    }));
}

export function currentTarget(job,owner,latest,now,env=process.env) {
  if (!enabled(job.channel,env) || !latest || !owner || String(latest._id)!==String(job.plan)
      || +latest.endDate!==+job.endDate || String(latest.user)!==String(job.user)) return null;
  const timing=renewalStage(latest.endDate,now);
  if (timing?.stage!==job.stage) return null;
  if (job.stage==="expired") {
    if (owner.role!=="user" || latest.status!=="expired" || +now-Number(latest.endDate)>3*86400000) return null;
  } else if (latest.status!=="active" || owner.role!=="agent") return null;
  return recipients(owner,job.channel).find(v=>digest(v)===job.recipientHash) || null;
}

export function failureState(error,attempts,now) {
  const invalid=["messaging/invalid-registration-token","messaging/registration-token-not-registered"].includes(error?.code);
  const permanent=invalid || error?.code==="EENVELOPE" || error?.responseCode===550;
  const state=permanent || attempts>=3 ? "failed":"retry";
  return {state,reason:invalid?"invalid-token":permanent?"recipient-rejected":
    error?.code==="EAUTH"?"email-auth":"provider-error",
    dueAt:state==="retry"?new Date(+now+(attempts===1?15:60)*60000):null};
}

export function renewalEmail(note,base,address,token) {
  const origin=new URL(base);
  if (origin.protocol!=="https:" || origin.username || origin.password) throw Error("Invalid app URL");
  const url=new URL("/subscribe",origin).href;
  if (!address || !token) throw Error("Missing email preferences link");
  const prefs=new URL("/api/email/unSubscribe",origin);
  prefs.search=new URLSearchParams({email:address,token}).toString();
  const text=[note.title,note.message,"Review your plan: "+url,"One-time payment. No automatic debit.","Need help? support@nestme.in","Unsubscribe from marketing and renewal emails: "+prefs.href].join("\n\n");
  const html=`<!doctype html><html lang="en"><body style="margin:0;background:#eff4f5;font-family:Arial,sans-serif;color:#142c40">
    <div style="max-width:560px;margin:24px auto;background:white;border-radius:16px;overflow:hidden">
      <div style="background:#102c40;padding:24px;color:white;font-size:25px;font-weight:bold">NestMe<span style="color:#eab869">.in</span></div>
      <div style="padding:28px"><p style="font-size:12px;font-weight:bold;letter-spacing:2px;color:#096d67">AGENT MEMBERSHIP</p>
      <h1 style="font-size:24px;line-height:1.3">${escapeHtml(note.title)}</h1>
      <p style="font-size:16px;line-height:1.65">${escapeHtml(note.message)}</p>
      <p style="margin:26px 0"><a style="display:inline-block;background:#086c68;color:white;padding:15px 22px;border-radius:9px;text-decoration:none;font-weight:bold" href="${escapeHtml(url)}">Review your plan →</a></p>
      <p style="font-size:14px;color:#486073">One-time payment. No automatic debit.</p>
      <p style="border-top:1px solid #dce6ea;padding-top:18px;font-size:13px">Questions? <a href="mailto:support@nestme.in">support@nestme.in</a></p>
      <a style="font-size:12px;color:#486073" href="${escapeHtml(prefs.href)}">Unsubscribe from marketing and renewal emails</a></div>
    </div></body></html>`;
  return {subject:"NestMe • "+note.title,text,html};
}

import { randomBytes } from "node:crypto";
import User from "@/models/User";
import { sendEmail } from "@/lib/sendEmail";
import { normalizeEmail,digest,ACTIVE_ACCOUNT } from "@/lib/securityRules";
import { readJson,json,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
export async function POST(req){
 try{
  const body=await readJson(req);const email=normalizeEmail(body.email);
  if(!email||/[,;<>]/.test(email))return json({message:"Valid email required"},400);
  const denied=await rateLimit("reset-ip",clientKey(req),30)||await rateLimit("reset-account",email,4);if(denied)return denied;
  const user=await User.findOne({email});
  if(ACTIVE_ACCOUNT(user)){
   const token=randomBytes(32).toString("hex");
   const stored=digest(token);
   const updated=await User.updateOne({_id:user._id,email,accountStatus:{$nin:["suspended","deleted"]},password:user.password??null},
     {$set:{resetToken:stored,resetTokenExpiry:new Date(Date.now()+600000)}});
   if(!updated.matchedCount)return json({message:"If an account exists, a password reset link has been sent."});
   const base=process.env.NEXT_PUBLIC_APP_URL||"https://www.nestme.in";
   const resetLink=new URL("/reset-password/"+token,base).href;
   try { await sendEmail({to:email,subject:"Reset your NestMe password",html:`<p>Reset your password using <a href="${resetLink}">this link</a>. The link expires in 10 minutes.</p>`}); }
   catch {
     await User.updateOne({_id:user._id,resetToken:stored},{$unset:{resetToken:1,resetTokenExpiry:1}});
     console.error("Password recovery email delivery failed");
   }
  }
  return json({message:"If an account exists, a password reset link has been sent."});
 }catch(e){return apiFailure(e);}
}

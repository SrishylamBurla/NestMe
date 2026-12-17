import { randomBytes } from "node:crypto";
import User from "@/models/User";
import { sendEmail } from "@/lib/sendEmail";
import { normalizeEmail,digest,ACTIVE_ACCOUNT } from "@/lib/securityRules";
import { readJson,json,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
export async function POST(req){
 try{
  const body=await readJson(req);const email=normalizeEmail(body.email);
  if(!email)return json({message:"Valid email required"},400);
  const denied=await rateLimit("reset-ip",clientKey(req),30)||await rateLimit("reset-account",email,4);if(denied)return denied;
  const user=await User.findOne({email});
  if(ACTIVE_ACCOUNT(user)){
   const token=randomBytes(32).toString("hex");
   user.resetToken=digest(token);user.resetTokenExpiry=new Date(Date.now()+10*60*1000);await user.save();
   const base=process.env.NEXT_PUBLIC_APP_URL||"https://www.nestme.in";
   const resetLink=new URL("/reset-password/"+token,base).href;
   await sendEmail({to:email,subject:"Reset your NestMe password",html:`<p>Reset your password using <a href="${resetLink}">this link</a>. The link expires in 10 minutes.</p>`});
  }
  return json({message:"If an account exists, a password reset link has been sent."});
 }catch(e){return apiFailure(e);}
}

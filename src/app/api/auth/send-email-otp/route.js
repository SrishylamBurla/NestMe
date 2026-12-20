import { randomInt,createHmac } from "node:crypto";
import User from "@/models/User";
import { sendEmail } from "@/lib/sendEmail";
import { normalizeEmail,ACTIVE_ACCOUNT } from "@/lib/securityRules";
import { readJson,json,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
export async function POST(req){
 try{
  const body=await readJson(req);const email=normalizeEmail(body.email);
  if(!email||/[,;<>]/.test(email))return json({message:"Valid email required"},400);
  const denied=await rateLimit("email-otp-ip",clientKey(req),30)||await rateLimit("email-otp",email,4);if(denied)return denied;
  const user=await User.findOne({email});
  if(ACTIVE_ACCOUNT(user) && user.isVerified === true){
    if(!process.env.JWT_SECRET)throw new Error("JWT secret missing");
    const otp=String(randomInt(100000,1000000));
    user.emailVerificationOTP=createHmac("sha256",process.env.JWT_SECRET).update(email+":"+otp).digest("hex");
    user.emailVerificationExpiry=new Date(Date.now()+10*60*1000);await user.save();
    await sendEmail({to:email,subject:"NestMe verification code",html:`<p>Your verification code is <strong>${otp}</strong>. It expires in 10 minutes.</p>`});
  }
  return json({message:"If this account exists, a verification code has been sent."});
 }catch(e){return apiFailure(e);}
}

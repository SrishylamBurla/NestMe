import { randomInt } from "node:crypto";
import User from "@/models/User";
import {sendEmail} from "@/lib/sendEmail";
import {emailAddress} from "@/lib/productionRules";
import {json,authRateLimit} from "@/lib/apiProtection";
export async function POST(req){
 try{
 const email=emailAddress((await req.json()).email);if(!email)return json({message:"Valid email required"},400);
 const denied=await authRateLimit(req,"email-otp-send",email,3);if(denied)return denied;
 const otp=String(randomInt(100000,1000000));
 const user=await User.findOneAndUpdate({email,accountStatus:{$nin:["suspended","deleted"]}},{$set:{emailVerificationOTP:otp,emailVerificationExpiry:new Date(Date.now()+600000)}});
 if(user)await sendEmail({to:email,subject:"NestMe verification code",html:`<p>Your NestMe code is <strong>${otp}</strong>. It expires in 10 minutes.</p>`});
 return json({message:"If the account exists, a code has been sent."});
 }catch(e){console.error("EMAIL OTP SEND",e.message);return json({message:"Unable to send code"},500);}
}

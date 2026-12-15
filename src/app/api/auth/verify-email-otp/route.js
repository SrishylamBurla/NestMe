import jwt from "jsonwebtoken";
import User from "@/models/User";
import {emailAddress} from "@/lib/productionRules";
import {json,authRateLimit} from "@/lib/apiProtection";
export async function POST(req){
 try{
 const body=await req.json(), email=emailAddress(body.email),otp=body.otp;
 if(!email||typeof otp!=="string"||!/^\d{6}$/.test(otp))return json({message:"Invalid code"},400);
 const denied=await authRateLimit(req,"email-otp-verify",email,5);if(denied)return denied;
 const user=await User.findOneAndUpdate({email,emailVerificationOTP:otp,emailVerificationExpiry:{$gt:new Date()},accountStatus:{$nin:["suspended","deleted"]}},{$unset:{emailVerificationOTP:1,emailVerificationExpiry:1},$set:{isVerified:true}});
 if(!user)return json({message:"Invalid or expired OTP"},400);
 const token=jwt.sign({id:user._id,role:user.role},process.env.JWT_SECRET,{expiresIn:"7d"});
 const res=json({id:user._id,name:user.name,role:user.role,token});res.cookies.set("token",token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:604800});return res;
 }catch(e){console.error("EMAIL OTP VERIFY",e.message);return json({message:"Unable to verify code"},500);}
}

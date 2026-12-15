import bcrypt from "bcryptjs";
import User from "@/models/User";
import {json,authRateLimit} from "@/lib/apiProtection";
export async function POST(req,{params}){
 try{
 const {token}=await params, {password}=await req.json();
 if(typeof token!=="string"||!/^[a-f0-9]{64}$/.test(token)||typeof password!=="string"||password.length<8||Buffer.byteLength(password)>72)return json({message:"Invalid token or password (minimum 8 characters)"},400);
 const denied=await authRateLimit(req,"password-reset",token,5);if(denied)return denied;
 const hash=await bcrypt.hash(password,10);
 const user=await User.findOneAndUpdate({resetToken:token,resetTokenExpiry:{$gt:new Date()},accountStatus:{$nin:["suspended","deleted"]}},{$set:{password:hash},$unset:{resetToken:1,resetTokenExpiry:1}});
 return user?json({message:"Password reset successful"}):json({message:"Invalid or expired token"},400);
 }catch(e){console.error("PASSWORD RESET",e.message);return json({message:"Unable to reset password"},500);}
}

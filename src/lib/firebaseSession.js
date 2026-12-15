import jwt from "jsonwebtoken";
import User from "@/models/User";
import connectDB from "@/lib/db";
import { firebaseAuth } from "@/lib/firebaseAdmin";
import { json, authRateLimit } from "@/lib/apiProtection";
import { emailAddress,accountActive } from "@/lib/productionRules";
export function firebaseLogin(provider){
 return async req=>{
  try{
   const body=await req.json();
   if(typeof body.idToken!=="string"||body.idToken.length>12000)return json({message:"Verified Firebase ID token required"},401);
   let claims;
   try{claims=await firebaseAuth().verifyIdToken(body.idToken,true);}catch{return json({message:"Unable to verify sign-in. Please sign in again."},401);}
   if(claims.firebase?.sign_in_provider!==provider)return json({message:"Incorrect sign-in provider"},401);
   const phone=provider==="phone"&&/^\+91\d{10}$/.test(claims.phone_number||"")?claims.phone_number.slice(-10):null;
   const email=provider==="google.com"&&claims.email_verified?emailAddress(claims.email):null;
   if(!phone&&!email)return json({message:"Verified Indian phone or Google email required"},400);
   const denied=await authRateLimit(req,"firebase-session",claims.uid,20);if(denied)return denied;
   await connectDB();
   const identity=phone?{phone}:{email};
   let user=await User.findOne(identity);
   if(!user){
    try{user=await User.create({...identity,name:claims.name||"User",avatar:claims.picture,role:"user",loginProvider:phone?"phone":"google"});}
    catch(e){if(e.code!==11000)throw e;user=await User.findOne(identity);}
   }
   if(!accountActive(user))return json({message:"Account unavailable"},403);
   const token=jwt.sign({id:user._id,role:user.role},process.env.JWT_SECRET,{expiresIn:"30d"});
   const res=json({success:true,id:user._id,token,user:{_id:user._id,name:user.name,email:user.email,phone:user.phone,avatar:user.avatar,role:user.role}});
   res.cookies.set("token",token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:2592000});
   return res;
  }catch(e){console.error("FIREBASE SESSION",e.message);return json({message:"Sign-in unavailable"},500);}
 };
}

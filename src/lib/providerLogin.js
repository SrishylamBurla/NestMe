import { OAuth2Client } from "google-auth-library";
import User from "@/models/User";
import { firebaseAuth } from "@/lib/firebaseAdmin";
import { authResponse } from "@/lib/authResponses";
import { json,readJson,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
import { normalizeEmail,verifiedPhone,ACTIVE_ACCOUNT } from "@/lib/securityRules";
export async function providerLogin(req,provider,{nativeGoogle=false}={}) {
  try{
    const {idToken}=await readJson(req);
    if(typeof idToken!=="string"||idToken.length>12000||!idToken)return json({message:"Verified identity token required"},401);
    const denied=await rateLimit("identity-provider",clientKey(req),80,900);if(denied)return denied;
    let claims;
    try{
      if(nativeGoogle){
        if(!process.env.GOOGLE_CLIENT_ID)return json({message:"Google sign-in unavailable"},503);
        const ticket=await new OAuth2Client(process.env.GOOGLE_CLIENT_ID).verifyIdToken({idToken,audience:process.env.GOOGLE_CLIENT_ID});
        claims=ticket.getPayload();
      }else{
        claims=await firebaseAuth().verifyIdToken(idToken,true);
        if(claims.firebase?.sign_in_provider!==provider)return json({message:"Incorrect sign-in provider"},401);
      }
    }catch{return json({message:"Identity could not be verified"},401);}
    if(provider==="phone"){
      const phone=verifiedPhone(claims.phone_number);
      if(!phone)return json({message:"Verified Indian mobile number required"},401);
      let user=await User.findOne({phone});
      if(!user){
        try{user=await User.create({name:"User",phone,phoneVerifiedAt:new Date(),loginProvider:"phone",role:"user"});}
        catch(e){if(e.code!==11000)throw e;user=await User.findOne({phone});}
      }
      if(!ACTIVE_ACCOUNT(user))return json({message:"Account unavailable"},403);
      // A verified phone can authenticate only its own stored account. Never merge using arbitrary client-supplied email.
      if(!user.phoneVerifiedAt && user.loginProvider!=="phone") return json({message:"This number is attached to another sign-in method. Sign in to that account first."},409);
      if(!user.phoneVerifiedAt){user.phoneVerifiedAt=new Date();await user.save();}
      return await authResponse(user,200,req,provider);
    }
    const email=normalizeEmail(claims.email);
    const googleId=nativeGoogle?claims.sub:claims.firebase?.identities?.["google.com"]?.[0];
    if(!email||claims.email_verified!==true||typeof googleId!=="string"||!googleId)return json({message:"Verified Google identity required"},401);
    const linked=await User.findOne({googleId});
    if(linked){
      if(!ACTIVE_ACCOUNT(linked))return json({message:"Account unavailable"},403);
      if(linked.email!==email)return json({message:"Your Google email has changed. Contact support to update your account."},409);
      return await authResponse(linked,200,req,provider);
    }
    let user=await User.findOne({email});
    if(!user){
      try{user=await User.create({email,name:String(claims.name||"User").slice(0,100),avatar:claims.picture,googleId,loginProvider:"google",isVerified:true,role:"user"});}
      catch(e){if(e.code!==11000)throw e;user=await User.findOne({email});}
    }
    if(!ACTIVE_ACCOUNT(user))return json({message:"Account unavailable"},403);
    if(user.googleId&&user.googleId!==googleId)return json({message:"Google account does not match the existing account"},409);
    // An unverified email/password registration cannot be silently taken over or merged.
    if(!user.googleId)return json({message:"Sign in with your existing method, then open Profile → Sign-in methods to link Google. Use Forgot password if needed."},409);

    return await authResponse(user,200,req,provider);
  }catch(e){return apiFailure(e);}
}

import bcrypt from "bcryptjs";
import connectDB from "@/lib/db";
import User from "@/models/User";
import { authResponse } from "@/lib/authResponses";
import { readJson,json,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
import { normalizeEmail,validPassword } from "@/lib/securityRules";
export async function POST(req) {
  try{
    const {name,email:rawEmail,password}=await readJson(req);
    const email=normalizeEmail(rawEmail);
    if(typeof name!=="string"||!name.trim()||name.trim().length>100||!email||!validPassword(password))return json({message:"Enter a name, valid email and password (8 characters minimum, up to 72 UTF-8 bytes)."},400);
    const denied=await rateLimit("register",clientKey(req),15);if(denied)return denied;
    await connectDB();
    if(await User.exists({email}))return json({message:"Email already registered"},409);
    const user=await User.create({name:name.trim(),email,password:await bcrypt.hash(password,12),role:"user"});
    return authResponse(user,201);
  }catch(e){return apiFailure(e);}
}

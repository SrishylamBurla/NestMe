import User from "@/models/User";
import { normalizeEmail } from "@/lib/securityRules";
import { readJson,json,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
export async function POST(req){
 try{
  const body=await readJson(req),email=normalizeEmail(body.email);
  if(!email)return json({exists:false},400);
  const denied=await rateLimit("check-account",clientKey(req),20,900);if(denied)return denied;
  return json({exists:!!await User.exists({email})});
 }catch(e){return apiFailure(e);}
}

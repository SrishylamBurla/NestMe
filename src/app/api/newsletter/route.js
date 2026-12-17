import Newsletter from "@/models/Temp";
import { normalizeEmail } from "@/lib/securityRules";
import { readJson,json,rateLimit,clientKey,apiFailure } from "@/lib/apiProtection";
export async function POST(req){
 try{
  const body=await readJson(req),email=normalizeEmail(body.email);
  if(!email)return json({message:"Valid email required"},400);
  const denied=await rateLimit("newsletter",clientKey(req),15);if(denied)return denied;
  await Newsletter.updateOne({email},{$setOnInsert:{email}},{upsert:true});
  return json({message:"Subscribed successfully"});
 }catch(e){return apiFailure(e);}
}

import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import ApiRateLimit from "@/models/ApiRateLimit";
import { digest } from "@/lib/securityRules";
import { getAuthUser } from "@/lib/getAuthUser";
import { ApiError, readJsonBody } from "@/lib/requestSecurity";
export const json=(body,status=200,headers={})=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store",...headers}});
export { ApiError, readBoundedBody, readMultipart } from "@/lib/requestSecurity";
export const readJson = readJsonBody;
export function clientKey(req) {
  // Vercel overwrites x-vercel-forwarded-for. On self-hosted systems a reverse proxy must overwrite x-real-ip.
  return (req.headers.get("x-vercel-forwarded-for")||req.headers.get("x-real-ip")||"unattributed").split(",")[0].trim().slice(0,100);
}
export async function rateLimit(scope,key,limit=10,windowSeconds=3600) {
  await connectDB();
  const bucket=Math.floor(Date.now()/(windowSeconds*1000));
  const id=digest(scope+":"+String(key)+":"+bucket);
  const update={$inc:{count:1},$setOnInsert:{expiresAt:new Date((bucket+2)*windowSeconds*1000)}};
  let doc;
  try{doc=await ApiRateLimit.findOneAndUpdate({_id:id},update,{upsert:true,returnDocument: "after",setDefaultsOnInsert:false});}
  catch(e){if(e.code!==11000)throw e;doc=await ApiRateLimit.findOneAndUpdate({_id:id},{$inc:{count:1}},{returnDocument: "after"});}
  if(!doc||doc.count>limit) return json({message:"Too many requests. Please try again later."},429,{"Retry-After":String(windowSeconds)});
  return null;
}
export async function requireUser(req,roles) {
  const user=await getAuthUser(req);
  if(!user)throw new ApiError("Unauthorized",401);
  if(roles&&!roles.includes(user.role))throw new ApiError("Forbidden",403);
  return user;
}
export function protectedRoute(handler,roles) {
  return async (req,ctx)=>{
    try {return await handler(req,ctx,await requireUser(req,roles));}
    catch(e){return apiFailure(e);}
  };
}
export function apiFailure(e) {
  if(e instanceof ApiError)return json({message:e.message},e.status);
  if(e?.code===11000)return json({message:"This record already exists"},409);
  if(e?.name==="ValidationError"||e?.name==="CastError")return json({message:"Invalid input"},400);
  console.error("API request failed",e?.name,e?.code);
  return json({message:"Unable to complete request"},500);
}

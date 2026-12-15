import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/getAuthUser";
import connectDB from "@/lib/db";
import mongoose from "mongoose";
import { createHash } from "node:crypto";
import { rateWindow } from "@/lib/productionRules";
export const json=(body,status=200,headers={})=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store",...headers}});
export async function adminOnly(req){
 const user=await getAuthUser(req);
 return !user?json({message:"Unauthorized"},401):user.role!=="admin"?json({message:"Forbidden"},403):null;
}
export async function rateLimit(scope,identity,max=10,seconds=900){
 await connectDB();
 const now=Date.now(), bucket=rateWindow(now,seconds);
 const key=createHash("sha256").update(JSON.stringify([scope,String(identity),bucket])).digest("hex");
 const coll=mongoose.connection.collection("api_rate_windows");
 const update={$inc:{count:1},$setOnInsert:{expiresAt:new Date((bucket+2)*seconds*1000)}};
 let doc;try{doc=await coll.findOneAndUpdate({_id:key},update,{upsert:true,returnDocument:"after"});}catch(e){if(e.code!==11000)throw e;doc=await coll.findOneAndUpdate({_id:key},update,{returnDocument:"after"});}
 if(!doc)return json({message:"Please retry"},503);
 if(doc.count>max)return json({message:"Too many requests. Try again later."},429,{"Retry-After":String(Math.ceil(((bucket+1)*seconds*1000-now)/1000))});
 return null;
}
export async function authRateLimit(req,scope,identity,max=10){
 // On Vercel only, use the platform-supplied client address. Other deployments should add edge rate limits.
 if(process.env.VERCEL==="1"){
  const ip=req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if(ip){const denied=await rateLimit(`${scope}:ip`,ip,Math.max(30,max*3));if(denied)return denied;}
 }
 return rateLimit(scope,identity,max);
}

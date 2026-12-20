import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { protectedRoute,json,readJson,rateLimit,ApiError } from "@/lib/apiProtection";
import { event,notify } from "@/lib/securityEvents";
import { activeFilter } from "@/lib/securityPolicy";
import { requestSessionToken } from "@/lib/requestSession";
import { sessionClaims } from "@/lib/sessionIdentity";
import { authResponse } from "@/lib/authResponses";
import { sessionKey } from "@/lib/sessionRevocation";
import { consumeCode } from "@/lib/adminFactor";
import SecurityEvent from "@/models/SecurityEvent";
import RevokedSession from "@/models/RevokedSession";
import User from "@/models/User";
import SupportTicket from "@/models/SupportTicket";
import SupportMessage from "@/models/SupportMessage";

export const GET=protectedRoute(async(req,ctx,user)=>{
  const current=sessionKey(await requestSessionToken(req));
  const filter=activeFilter(user);
  const [sessions,history,count]=await Promise.all([
    SecurityEvent.find(filter).sort({lastSeen:-1}).limit(50).select("device method createdAt lastSeen until").lean(),
    SecurityEvent.find({user:user._id,kind:{$nin:["challenge","factor"]},expiresAt:{$gt:new Date()}})
      .sort({createdAt:-1}).limit(30).select("-_id kind method device createdAt detail endedAt").lean(),
    SecurityEvent.countDocuments(filter),
  ]);
  return json({sessions:sessions.map(({_id,...item})=>({...item,id:_id,current:_id===current})),history,count});
});

async function deletionRequest(user,req) {
  const subject="Account deletion request";
  const message="Please verify my identity and review my request to delete this NestMe account. Check listings and billing before acting.";
  const ticket=await mongoose.connection.transaction(async session=>{
    const previous=await SupportTicket.findOne({user:user._id,subject,status:{$in:["open","waiting"]}}).session(session);
    if(previous)return previous;
    const [created]=await SupportTicket.create([{
      ticketNumber:"NM-"+randomUUID(),user:user._id,createdByRole:user.role,subject,
      category:"account",priority:"high",lastMessage:message,lastMessageAt:new Date(),unreadAdmin:1,unreadUser:0
    }],{session});
    await SupportMessage.create([{ticket:created._id,sender:user._id,senderRole:user.role,message,attachments:[]}],{session});
    return created;
  });
  await event(user,"deletion requested",req);
  await notify(user,"Account deletion requested","A deletion request was submitted for review. Your account is still active.");
  return json({message:"Request sent to Support for review. Your account remains active.",ticket:ticket.ticketNumber});
}

export const POST=protectedRoute(async(req,ctx,user)=>{
  const {action,id,password,code,confirmation}=await readJson(req,2048);
  const token=await requestSessionToken(req);
  const current=sessionKey(token);
  const denied=await rateLimit("security-actions",user._id,12,900);
  if(denied)return denied;
  if(action==="revoke"){
    if(typeof id!=="string"||!/^[a-f0-9]{64}$/.test(id)||id===current)throw new ApiError("Choose another session.");
    const row=await SecurityEvent.findOne({...activeFilter(user),_id:id}).lean();
    if(!row)throw new ApiError("Session no longer active.",404);
    await RevokedSession.updateOne({_id:id},{$setOnInsert:{expiresAt:row.until}},{upsert:true});
    await SecurityEvent.updateOne({_id:id,user:user._id},{$set:{endedAt:new Date()}});
    global.io?.in("session:"+id).disconnectSockets(true);
    await event(user,"session ended remotely",req);
    return json({message:"Signed out that session."});
  }
  if(!["others","delete"].includes(action))throw new ApiError("Invalid action.");
  if(action==="delete"&&(user.role==="admin"||confirmation!=="DELETE"))throw new ApiError("Deletion request unavailable.",403);
  if(user.role==="admin"){
    await consumeCode(req,user,code);
  }else if(user.password){
    if(typeof password!=="string"||!password||Buffer.byteLength(password)>72||!await bcrypt.compare(password,user.password))
      throw new ApiError("Check your NestMe password.",401);
  }else{
    const claims=sessionClaims(token);
    const original=await SecurityEvent.exists({_id:current,user:user._id,kind:"session",method:{$in:["phone","google.com","email code"]}});
    if(!original||!claims?.iat||Date.now()/1000-claims.iat>300)throw new ApiError("Sign out and sign in again, then retry within five minutes.",403);
  }
  if(action==="delete")return deletionRequest(user,req);
  const updated=await User.findOneAndUpdate({_id:user._id,accountStatus:"active",
    sessionVersion:user.sessionVersion||{$in:[0,null]}},{$inc:{sessionVersion:1}},{returnDocument:"after"});
  if(!updated)throw new ApiError("Account changed. Please sign in again.",409);
  await event(updated,"all other sessions ended",req);
  return authResponse(updated,200,req,"rotation",user.$locals.factor);
});

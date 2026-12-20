import {randomUUID} from "node:crypto";
import {protectedRoute,readJson,rateLimit,json,ApiError} from "@/lib/apiProtection";
import Delivery from "@/models/RenewalDelivery";
import Subscription from "@/models/Subscription";
import {canRetry,parseFilters,historyPipeline,termFilter,retryReasons} from "@/lib/adminNotificationRules";
import {enabled,currentTarget} from "@/lib/renewalDeliveryRules";
import {handle} from "@/lib/renewalDelivery";
import User from "@/models/User";

export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;

export const GET=protectedRoute(async req=>{
  const filters=parseFilters(new URL(req.url).searchParams);
  const now=new Date();
  const flags={email:enabled("email"),push:enabled("push")};
  const model=filters.view==="terms"?Subscription:Delivery;
  const [[history],counts,upcoming,overdue]=await Promise.all([
    model.aggregate(historyPipeline(filters,now)).option({maxTimeMS:8000,allowDiskUse:true}),
    Delivery.aggregate([{$match:{createdAt:{$gte:new Date(+now-30*86400000)}}},
      {$group:{_id:"$state",count:{$sum:1}}}]).option({maxTimeMS:6000}),
    Subscription.countDocuments(termFilter("upcoming",now)).maxTimeMS(6000),
    Subscription.countDocuments(termFilter("overdue",now)).maxTimeMS(6000),
  ]);
  const summary=Object.fromEntries(counts.map(row=>[row._id,row.count]));
  return json({summary,flags,upcoming,overdue,asOf:now,total:history.total[0]?.n||0,
    rows:history.rows.map(row=>({...row,retryable:canRetry(row,flags)}))});
},["admin"]);

export const POST=protectedRoute(async(req,ctx,admin)=>{
  const {id}=await readJson(req,1024);
  if(typeof id!=="string" || !/^[a-f0-9]{64}$/.test(id)) throw new ApiError("Invalid delivery");
  const denied=await rateLimit("admin-renewal-retry",admin._id,30);
  if(denied)return denied;
  const filter={_id:id,state:"failed",manualAt:{$exists:false},reason:{$in:retryReasons}};
  const existing=await Delivery.findOne(filter).lean();
  if(!existing)throw new ApiError("This delivery cannot be retried.",409);
  const [owner,latest]=await Promise.all([
    User.findById(existing.user).select("role accountStatus email isVerified emailSubscribed fcmTokens").lean(),
    Subscription.findOne({user:existing.user}).sort({createdAt:-1,_id:-1}).lean(),
  ]);
  if(!currentTarget(existing,owner,latest,new Date()))throw new ApiError("The plan, channel or recipient is no longer eligible.",409);
  const lease=randomUUID();
  const job=await Delivery.findOneAndUpdate(filter,{$inc:{attempts:1},$set:{
    state:"sending",manualAt:new Date(),manualBy:admin._id,previousFailure:existing.reason,
    lease,dueAt:new Date(Date.now()+120000),
  }},{returnDocument:"after"}).lean();
  if(!job)throw new ApiError("Another request already claimed this delivery.",409);
  let outcome;
  try { outcome=await handle(job); }
  catch { outcome={state:"failed",reason:"provider-error",dueAt:null}; }
  if(outcome.state==="retry")outcome={...outcome,state:"failed",dueAt:null};
  const saved=await Delivery.updateOne({_id:id,lease},{$set:outcome,$unset:{lease:1}});
  if(!saved.modifiedCount) throw new ApiError("Refresh to check the final status.",409);
  return json({state:outcome.state});
},["admin"]);

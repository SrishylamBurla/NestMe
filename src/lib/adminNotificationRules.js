import { ApiError } from "./requestSecurity.js";
import { reminderHorizon } from "./renewalTiming.js";

export const retryReasons=["provider-error","email-auth"];
export function canRetry(row,flags) {
  return row.state==="failed" && row.account==="active" && flags[row.channel]===true &&
    retryReasons.includes(row.reason) && !row.manualAt;
}

export function parseFilters(params) {
  const pick=(key,values)=>{
    const value=params.get(key)||values[0];
    if (!values.includes(value)) throw new ApiError("Invalid "+key);
    return value;
  };
  const view=pick("view",["deliveries","terms"]);
  const state=pick("state",view==="terms"?
    ["all","upcoming","overdue","expired","active","cancelled"]:
    ["all","failed","retry","queued","sending","accepted","skipped"]);
  const channel=pick("channel",["all","email","push"]);
  const account=pick("account",["all","active","inactive","deleted","missing"]);
  const q=(params.get("q")||"").trim();
  const page=Number(params.get("page")||1);
  if(q.length>80 || !Number.isInteger(page) || page<1 || page>10000) throw new ApiError("Invalid search or page");
  return {view,state,channel,account,q,page};
}

export function termFilter(state,now) {
  if(state==="upcoming")return {status:"active",endDate:{$gt:now,$lt:reminderHorizon(now)}};
  if(state==="overdue")return {status:"active",endDate:{$lte:now}};
  if(state==="active")return {status:"active",endDate:{$gt:now}};
  return state==="all"?{}:{status:state};
}

export function historyPipeline(filters,now) {
  const {view,state,channel,account,q,page}=filters;
  const terms=view==="terms";
  const match=terms?termFilter(state,now):{
    ...(state==="all"?{}:{state}),...(channel==="all"?{}:{channel}),
  };
  const pipeline=[
    {$match:match},
    {$sort:terms && ["upcoming","active"].includes(state)?{endDate:1,_id:1}:terms?{endDate:-1,_id:-1}:{updatedAt:-1,_id:-1}},
    {$lookup:{from:"users",localField:"user",foreignField:"_id",as:"owner",pipeline:[{$project:{name:1,email:1,accountStatus:1}}]}},
    {$set:{owner:{$arrayElemAt:["$owner",0]}}},
    {$set:{account:{$switch:{branches:[
      {case:{$eq:[{$type:"$owner"},"missing"]},then:"missing"},
      {case:{$eq:["$owner.accountStatus","deleted"]},then:"deleted"},
      {case:{$ne:[{$ifNull:["$owner.accountStatus","active"]},"active"]},then:"inactive"},
    ],default:"active"}},ref:{$toString:"$_id"},userRef:{$toString:"$user"}}},
  ];
  if(account!=="all")pipeline.push({$match:{account}});
  if(q){
    const literal=q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    pipeline.push({$match:{$or:["owner.name","owner.email","ref","userRef"].map(field=>({[field]:{$regex:literal,$options:"i"}}))}});
  }
  const projection={_id:1,userRef:1,account:1,endDate:1,
    name:{$cond:[{$eq:["$account","deleted"]},"","$owner.name"]},
    ...(terms?{plan:1,status:1,nextReminderAt:1}:{channel:1,state:1,stage:1,attempts:1,updatedAt:1,acceptedAt:1,dueAt:1,reason:1,manualAt:1})};
  pipeline.push({$facet:{total:[{$count:"n"}],rows:[{$skip:(page-1)*15},{$limit:15},{$project:projection}]}});
  return pipeline;
}

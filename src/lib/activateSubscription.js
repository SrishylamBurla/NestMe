import mongoose from "mongoose";
import User from "@/models/User";
import Property from "@/models/Property";
import AgentProfile from "@/models/AgentProfile";
import Subscription from "@/models/Subscription";
import PaymentReceipt from "@/models/PaymentReceipt";
import {accountActive} from "@/lib/productionRules";
export async function activateSubscription(user,payment){
 if(!payment?.id||!payment.provider)throw new Error("Verified payment required");
 const key=`${payment.provider}:${payment.id}`;
 let agentId;
 try{
 await mongoose.connection.transaction(async session=>{
  const previous=await PaymentReceipt.findById(key).session(session);
  if(previous){if(String(previous.user)!==String(user._id))throw new Error("Payment belongs to another account");agentId=previous.agent;return;}
  const account=await User.findById(user._id).session(session);
  if(!accountActive(account)||account.role==="admin")throw new Error("Account unavailable");
  const agent=await AgentProfile.findOneAndUpdate({user:account._id},{$setOnInsert:{user:account._id}},{upsert:true,new:true,session});
  agentId=agent._id;
  const current=await Subscription.findOne({user:account._id}).session(session);
  const now=new Date(),base=current?.status==="active"&&current.endDate>now?current.endDate:now;
  const endDate=new Date(+base+30*86400000);
  await Subscription.findOneAndUpdate({user:account._id},{$set:{plan:"basic",price:999,status:"active",startDate:now,endDate,paymentId:key}},{upsert:true,new:true,session});
  await Property.updateMany({owner:account._id,agent:null},{$set:{agent:agentId}},{session});
  await User.updateOne({_id:account._id},{$set:{role:"agent",agentProfileId:agentId}},{session});
  await PaymentReceipt.create([{_id:key,user:account._id,agent:agentId,provider:payment.provider,amount:payment.amount,currency:payment.currency}],{session});
 });
 }catch(e){
  if(e.code!==11000)throw e;
  const previous=await PaymentReceipt.findById(key);if(!previous||String(previous.user)!==String(user._id))throw e;agentId=previous.agent;
 }
 return {agent:{_id:agentId}};
}

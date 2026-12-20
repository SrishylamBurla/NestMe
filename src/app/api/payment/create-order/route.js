import { randomUUID } from "node:crypto";
import { protectedRoute,readJson,json,rateLimit } from "@/lib/apiProtection";
import { BASIC_PLAN } from "@/lib/securityRules";
import { razorpayClient } from "@/lib/paymentProviders";
import { gateways } from "@/lib/billing";
import PaymentOrder from "@/models/PaymentOrder";
export const POST=protectedRoute(async(req,ctx,user)=>{
 const {plan}=await readJson(req);
 if(plan!==BASIC_PLAN.plan)return json({message:"Invalid plan"},400);
 if(!gateways().some(g=>g.id==="razorpay"))return json({message:"This payment method is currently unavailable."},503);
 const denied=await rateLimit("razorpay-order",user._id,10);if(denied)return denied;
 const order=await razorpayClient().orders.create({amount:BASIC_PLAN.razorpayAmount,currency:"INR",receipt:"nm_"+randomUUID().replace(/-/g,""),notes:{userId:String(user._id),plan}});
 await PaymentOrder.create({_id:"razorpay:"+order.id,provider:"razorpay",externalId:order.id,user:user._id,plan,amount:BASIC_PLAN.razorpayAmount,currency:"INR"});
 return json(order);
},["user","agent"]);

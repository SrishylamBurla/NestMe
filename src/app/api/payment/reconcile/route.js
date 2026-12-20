import { protectedRoute,readJson,json,rateLimit } from "@/lib/apiProtection";
import { validReference,reconcileOrder } from "@/lib/billing";
import { razorpayClient,stripeClient } from "@/lib/paymentProviders";
import { activateSubscription } from "@/lib/activateSubscription";
import PaymentOrder from "@/models/PaymentOrder";

export const POST=protectedRoute(async(req,ctx,user)=>{
  const {provider,reference}=await readJson(req,1024);
  if(!validReference(provider,reference))return json({message:"Invalid payment reference."},400);
  const denied=await rateLimit("check-order",user._id,20,900);
  if(denied)return denied;
  const order=await PaymentOrder.findOne({_id:provider+":"+reference,provider,externalId:reference,user:user._id}).lean();
  if(!order)return json({message:"Order not found for this account."},404);
  const status=await reconcileOrder(order,user._id,{razorpay:razorpayClient,stripe:stripeClient,activate:activateSubscription});
  return json({status,success:status==="credited"},status==="credited"?200:202);
},["user","agent"]);

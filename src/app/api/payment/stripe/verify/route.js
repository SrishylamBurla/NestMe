import { protectedRoute,readJson,json,rateLimit } from "@/lib/apiProtection";
import PaymentOrder from "@/models/PaymentOrder";
import { stripeClient } from "@/lib/paymentProviders";
import { creditStripeSession } from "@/lib/stripeCredit";
export const POST=protectedRoute(async(req,ctx,user)=>{
 const {sessionId}=await readJson(req);
 if(typeof sessionId!=="string"||!/^cs_[a-zA-Z0-9_]+$/.test(sessionId))return json({success:false,message:"Invalid checkout session"},400);
 const denied=await rateLimit("stripe-verify",user._id,30,900);if(denied)return denied;
 if(!await PaymentOrder.exists({_id:"stripe:"+sessionId,user:user._id}))return json({message:"Order not found"},404);
 const session=await stripeClient().checkout.sessions.retrieve(sessionId);
 const {agent,alreadyCredited}=await creditStripeSession(session,user._id);
 return json({success:true,agentProfileId:agent._id,alreadyCredited});
},["user","agent"]);

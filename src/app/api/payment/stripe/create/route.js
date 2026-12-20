import { protectedRoute,readJson,json,rateLimit } from "@/lib/apiProtection";
import { BASIC_PLAN } from "@/lib/securityRules";
import { stripeClient } from "@/lib/paymentProviders";
import { gateways } from "@/lib/billing";
import PaymentOrder from "@/models/PaymentOrder";
export const POST=protectedRoute(async(req,ctx,user)=>{
 const {plan}=await readJson(req);if(plan!=="basic")return json({message:"Invalid plan"},400);
 if(!gateways().some(g=>g.id==="stripe"))return json({message:"This payment method is currently unavailable."},503);
 const denied=await rateLimit("stripe-order",user._id,10);if(denied)return denied;
 const base=process.env.NEXT_PUBLIC_APP_URL||"https://www.nestme.in";
 const session=await stripeClient().checkout.sessions.create({
  payment_method_types:["card"],mode:"payment",
  line_items:[{price_data:{currency:"usd",product_data:{name:"NestMe Agent Plan"},unit_amount:BASIC_PLAN.stripeAmount},quantity:1}],
  metadata:{userId:String(user._id),plan},success_url:base.replace(/\/$/,"")+"/payment-success?session_id={CHECKOUT_SESSION_ID}",cancel_url:base.replace(/\/$/,"")+"/subscribe"
 });
 await PaymentOrder.create({_id:"stripe:"+session.id,provider:"stripe",externalId:session.id,user:user._id,plan,amount:BASIC_PLAN.stripeAmount,currency:"usd"});
 return json({url:session.url});
},["user","agent"]);

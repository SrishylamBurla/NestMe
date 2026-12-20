import { createHmac } from "node:crypto";
import { safeEqual,validRazorpayPayment } from "@/lib/securityRules";
import { json,apiFailure,readBoundedBody } from "@/lib/apiProtection";
import { razorpayClient } from "@/lib/paymentProviders";
import { activateSubscription } from "@/lib/activateSubscription";
import PaymentOrder from "@/models/PaymentOrder";
import connectDB from "@/lib/db";
export async function POST(req){
 const secret=process.env.RAZORPAY_WEBHOOK_SECRET;
 if(!secret)return json({message:"Webhook not configured"},503);
 try{
  const body=await readBoundedBody(req, 1024 * 1024);
  if(!safeEqual(createHmac("sha256",secret).update(body).digest("hex"),req.headers.get("x-razorpay-signature")))return json({message:"Invalid webhook signature"},400);
  let event;
  try{event=JSON.parse(body.toString("utf8"));}catch{return json({message:"Invalid webhook"},400);}
  if(!event||typeof event!=="object"||Array.isArray(event))return json({message:"Invalid webhook"},400);
  if(event.event!=="payment.captured")return json({received:true});
  const reference=event.payload?.payment?.entity;
  if(!reference?.id||!reference?.order_id)return json({message:"Invalid webhook"},400);
  await connectDB();
  const order=await PaymentOrder.findById("razorpay:"+reference.order_id);
  if(!order)return json({received:true,matched:false}); // other/older orders are reconciled manually
  const payment=await razorpayClient().payments.fetch(reference.id);
  if(payment?.id!==reference.id||!validRazorpayPayment(order,payment,order.user))return json({message:"Payment does not match the recorded order"},409);
  await activateSubscription(order.user,order._id,payment.id);
  return json({received:true});
 }catch(e){return apiFailure(e);}
}

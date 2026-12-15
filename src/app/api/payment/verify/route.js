import {createHmac,timingSafeEqual} from "node:crypto";
import Razorpay from "razorpay";
import {getAuthUser} from "@/lib/getAuthUser";
import {json,rateLimit} from "@/lib/apiProtection";
import {activateSubscription} from "@/lib/activateSubscription";
export async function POST(req){
 try{
 const user=await getAuthUser(req);if(!user)return json({success:false},401);
 const {razorpay_order_id:orderId,razorpay_payment_id:paymentId,razorpay_signature:sig}=await req.json();
 if(typeof orderId!=="string"||!/^order_[a-z0-9]+$/i.test(orderId)||typeof paymentId!=="string"||!/^pay_[a-z0-9]+$/i.test(paymentId)||typeof sig!=="string"||!/^[a-f0-9]{64}$/i.test(sig))return json({success:false,message:"Invalid payment data"},400);
 const denied=await rateLimit("razorpay-verify",user._id,20);if(denied)return denied;
 const expected=createHmac("sha256",process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest();
 if(!timingSafeEqual(expected,Buffer.from(sig,"hex")))return json({success:false,message:"Invalid payment signature"},400);
 const client=new Razorpay({key_id:process.env.RAZORPAY_KEY_ID,key_secret:process.env.RAZORPAY_KEY_SECRET});
 const [order,payment]=await Promise.all([client.orders.fetch(orderId),client.payments.fetch(paymentId)]);
 if(order.notes?.userId!==String(user._id)||order.notes?.plan!=="basic"||order.amount!==99900||order.currency!=="INR"||payment.order_id!==orderId||payment.amount!==99900||payment.currency!=="INR"||payment.status!=="captured")return json({success:false,message:"Payment not confirmed for this account"},400);
 const {agent}=await activateSubscription(user,{provider:"razorpay",id:paymentId,amount:99900,currency:"INR"});
 return json({success:true,agentProfileId:agent._id});
 }catch(e){console.error("PAYMENT VERIFY",e.message);return json({success:false,message:"Unable to verify payment"},500);}
}

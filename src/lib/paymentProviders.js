import Razorpay from "razorpay";
import Stripe from "stripe";
import { ApiError } from "@/lib/apiProtection";
export function razorpayClient(){
 if(!process.env.RAZORPAY_KEY_ID||!process.env.RAZORPAY_KEY_SECRET)throw new ApiError("Payment service is not configured",503);
 return new Razorpay({key_id:process.env.RAZORPAY_KEY_ID,key_secret:process.env.RAZORPAY_KEY_SECRET});
}
export function stripeClient(){
 if(!process.env.STRIPE_SECRET_KEY)throw new ApiError("Payment service is not configured",503);
 return new Stripe(process.env.STRIPE_SECRET_KEY);
}

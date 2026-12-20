import { stripeClient } from "@/lib/paymentProviders";
import { creditStripeSession } from "@/lib/stripeCredit";
import { ApiError,json,apiFailure,readBoundedBody } from "@/lib/apiProtection";
import connectDB from "@/lib/db";
export async function POST(req){
 if(!process.env.STRIPE_WEBHOOK_SECRET)return json({message:"Webhook not configured"},503);
 let event;const stripe=stripeClient();
 try{event=stripe.webhooks.constructEvent(await readBoundedBody(req,1024*1024),req.headers.get("stripe-signature"),process.env.STRIPE_WEBHOOK_SECRET);}
 catch(error){if(error instanceof ApiError)return apiFailure(error);return json({message:"Invalid webhook signature"},400);}
 try{
  if(["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type)){
   const session=event.data.object;
   if(session.payment_status==="paid"){
    await connectDB();
    await creditStripeSession(session,session.metadata?.userId);
   }
  }
  return json({received:true});
 }catch(e){return apiFailure(e);}
}

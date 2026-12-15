import {getStripe} from "@/lib/stripe";
import {activateStripeSession} from "@/lib/stripeActivation";
import {json} from "@/lib/apiProtection";
export async function POST(req){
 if(!process.env.STRIPE_WEBHOOK_SECRET)return json({message:"Webhook not configured"},503);
 let event;
 try{event=getStripe().webhooks.constructEvent(await req.text(),req.headers.get("stripe-signature"),process.env.STRIPE_WEBHOOK_SECRET);}catch{return json({message:"Invalid signature"},400);}
 try{
 if(["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type)&&event.data.object.payment_status==="paid"&&event.data.object.metadata?.plan==="basic"&&event.data.object.metadata?.nestmeCheckout==="2")await activateStripeSession(event.data.object,event.data.object.metadata.userId);
 return json({received:true});
 }catch(e){console.error("STRIPE WEBHOOK",e.message);return json({message:"Activation failed"},500);}
}

import { BASIC_PLAN, validRazorpayPayment, validStripePayment } from "./securityRules.js";

export const termDays = 30;
export function extendTerm(now, previousEnd) {
  const start = Math.max(+now, +(previousEnd || now));
  return new Date(start + termDays * 86400000);
}

export function gateways(env = process.env) {
  const razor = env.RAZORPAY_KEY_ID || "";
  const stripe = env.STRIPE_SECRET_KEY || "";
  return [
    { id:"razorpay", name:"Razorpay", amount:BASIC_PLAN.razorpayAmount, currency:"INR",
      available:Boolean(razor && razor===env.NEXT_PUBLIC_RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET),
      test:razor.startsWith("rzp_test_") },
    { id:"stripe", name:"Stripe", amount:BASIC_PLAN.stripeAmount, currency:"USD",
      available:Boolean(stripe && env.STRIPE_WEBHOOK_SECRET && env.NEXT_PUBLIC_APP_URL),
      test:stripe.includes("_test_") },
  ].filter(item=>item.available);
}

export function paymentRow(order) {
  return { reference:order.externalId, provider:order.provider, amount:order.amount,
    currency:order.currency.toUpperCase(), status:order.status, createdAt:order.createdAt,
    creditedAt:order.creditedAt || null };
}

export function validReference(provider,reference) {
  return typeof reference==="string" && reference.length<=255 &&
    ((provider==="razorpay" && /^order_[A-Za-z0-9]+$/.test(reference)) ||
      (provider==="stripe" && /^cs_[A-Za-z0-9_]+$/.test(reference)));
}

// Only provider responses may be passed to this function. Ignore browser payment claims.
export async function reconcileOrder(order,userId,{razorpay,stripe,activate}) {
  if(!order || String(order.user)!==String(userId))throw new Error("Unmatched order");
  if(order.status==="credited")return "credited";
  if(order.status!=="pending")return "pending";
  let id;
  if(order.provider==="razorpay"){
    const result=await razorpay().orders.fetchPayments(order.externalId);
    const payment=result?.items?.find(item=>validRazorpayPayment(order,item,userId) &&
      /^pay_[a-zA-Z0-9]+$/.test(item.id) && !item.amount_refunded && !item.refund_status);
    id=payment?.id;
  }else if(order.provider==="stripe"){
    const client=stripe();
    const session=await client.checkout.sessions.retrieve(order.externalId);
    if(validStripePayment(order,session,userId)){
      const intent=await client.paymentIntents.retrieve(session.payment_intent,{expand:["latest_charge"]});
      const charge=intent.latest_charge;
      if(intent.id===session.payment_intent && intent.status==="succeeded" && charge?.paid &&
         !charge.disputed && !charge.refunded && !charge.amount_refunded)id=intent.id;
    }
  }
  if(!id)return "pending";
  await activate(userId,order._id,id);
  return "credited";
}

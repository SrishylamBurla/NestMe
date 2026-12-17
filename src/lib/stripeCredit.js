import PaymentOrder from "@/models/PaymentOrder";
import { validStripePayment } from "@/lib/securityRules";
import { activateSubscription } from "@/lib/activateSubscription";
import { ApiError } from "@/lib/apiProtection";
export async function creditStripeSession(session,userId){
 const order=await PaymentOrder.findOne({_id:"stripe:"+session.id,user:userId});
 if(!validStripePayment(order,session,userId))throw new ApiError("Stripe payment could not be verified",409);
 return activateSubscription(userId,order._id,session.payment_intent);
}

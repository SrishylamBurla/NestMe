import User from "@/models/User";
import connectDB from "@/lib/db";
import {activateSubscription} from "@/lib/activateSubscription";
export async function activateStripeSession(session,userId){
 if(session.payment_status!=="paid"||session.mode!=="payment"||session.amount_total!==1200||session.currency!=="usd"||session.metadata?.nestmeCheckout!=="2"||session.metadata?.plan!=="basic"||!session.metadata?.userId||String(userId)!==session.metadata.userId)throw new Error("Payment not confirmed");
 await connectDB();
 const user=await User.findById(userId);
 if(!user)throw new Error("Account unavailable");
 return activateSubscription(user,{provider:"stripe",id:session.id,amount:session.amount_total,currency:"USD"});
}

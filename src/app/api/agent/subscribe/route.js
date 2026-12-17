import { protectedRoute,json } from "@/lib/apiProtection";
import { activeSubscriptionQuery } from "@/lib/securityRules";
import Subscription from "@/models/Subscription";
// Legacy subscription activation is deliberately retired. Verify a payment through its provider instead.
export const POST=protectedRoute(async()=>json({message:"Complete verified payment to activate an agent subscription."},403));
export const GET=protectedRoute(async(req,ctx,user)=>{
 const subscription=await Subscription.findOne(activeSubscriptionQuery(user._id)).sort({endDate:-1});
 return json({subscription,isActive:!!subscription,daysRemaining:subscription?Math.max(0,Math.ceil((+subscription.endDate-Date.now())/86400000)):0});
});

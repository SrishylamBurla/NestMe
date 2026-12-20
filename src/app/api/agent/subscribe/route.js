import { protectedRoute,json } from "@/lib/apiProtection";
import { activeSubscriptionQuery,listingAccessFor } from "@/lib/securityRules";
import { gateways,paymentRow,termDays } from "@/lib/billing";
import Subscription from "@/models/Subscription";
import Property from "@/models/Property";
import PaymentOrder from "@/models/PaymentOrder";
import AgentProfile from "@/models/AgentProfile";

export const POST=protectedRoute(async()=>json({message:"Complete verified payment to activate an agent subscription."},403));
export const GET=protectedRoute(async(req,ctx,user)=>{
  const now=new Date();
  const [subscription,last,orders,count,agent]=await Promise.all([
    Subscription.findOne(activeSubscriptionQuery(user._id,now)).sort({endDate:-1}).lean(),
    Subscription.findOne({user:user._id}).sort({createdAt:-1,_id:-1}).select("endDate status").lean(),
    PaymentOrder.find({user:user._id}).sort({createdAt:-1}).limit(20).lean(),
    Property.countDocuments({owner:user._id}).maxTimeMS(8000),
    user.role==="agent"?AgentProfile.findOne({user:user._id}).select("_id").lean():null,
  ]);
  const active=Boolean(subscription && user.role==="agent");
  return json({subscription,isActive:active,agentProfileId:active?agent?._id:null,
    status:active?"active":subscription?"review":!last?"free":last.status==="cancelled"?"cancelled":"expired",
    daysRemaining:active?Math.ceil((+subscription.endDate-now.getTime())/86400000):0,
    access:listingAccessFor(user,count),termDays,gateways:user.role==="admin"?[]:gateways(),
    orders:orders.map(paymentRow)});
});

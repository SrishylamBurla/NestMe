import {getStripe} from "@/lib/stripe";
import {getAuthUser} from "@/lib/getAuthUser";
import {json,rateLimit} from "@/lib/apiProtection";
import {activateStripeSession} from "@/lib/stripeActivation";
export async function POST(req){
 try{
 const user=await getAuthUser(req);if(!user)return json({success:false},401);
 const {sessionId}=await req.json();if(typeof sessionId!=="string"||!/^cs_[a-z0-9_]+$/i.test(sessionId))return json({success:false,message:"Invalid session"},400);
 const denied=await rateLimit("stripe-verify",user._id,20);if(denied)return denied;
 const session=await getStripe().checkout.sessions.retrieve(sessionId);
 if(session.metadata?.userId!==String(user._id)||session.payment_status!=="paid")return json({success:false,message:"Payment not confirmed for this account"},400);
 const {agent}=await activateStripeSession(session,user._id);
 return json({success:true,agentProfileId:agent._id});
 }catch(e){console.error("STRIPE VERIFY",e.message);return json({success:false,message:"Unable to verify payment"},500);}
}

import {getStripe} from "@/lib/stripe";
import {getAuthUser} from "@/lib/getAuthUser";
import {json,rateLimit} from "@/lib/apiProtection";
export async function POST(req){
 try{
 const user=await getAuthUser(req);if(!user)return json({success:false},401);
 const {plan}=await req.json();if(plan!=="basic"||user.role==="admin")return json({message:"Invalid plan or account"},400);
 const denied=await rateLimit("stripe-checkout",user._id,10);if(denied)return denied;
 const base=process.env.NEXT_PUBLIC_APP_URL||"https://nestme.in";
 const session=await getStripe().checkout.sessions.create({payment_method_types:["card"],mode:"payment",line_items:[{price_data:{currency:"usd",product_data:{name:"NestMe Agent Plan"},unit_amount:1200},quantity:1}],metadata:{userId:String(user._id),plan,nestmeCheckout:"2"},success_url:`${base}/payment-success?session_id={CHECKOUT_SESSION_ID}`,cancel_url:`${base}/subscribe`});
 return json({url:session.url});
 }catch(e){console.error("STRIPE CHECKOUT",e.message);return json({message:"Unable to start checkout"},500);}
}

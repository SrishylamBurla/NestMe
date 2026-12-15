// import Razorpay from "razorpay";
// import {getAuthUser} from "@/lib/getAuthUser";
// import {json,rateLimit} from "@/lib/apiProtection";
// export async function POST(req){
//  try{
//  const user=await getAuthUser(req);if(!user)return json({message:"Unauthorized"},401);
//  const {plan}=await req.json();if(plan!=="basic"||user.role==="admin")return json({message:"Invalid plan or account"},400);
//  const denied=await rateLimit("razorpay-order",user._id,10);if(denied)return denied;
//  const razorpay=new Razorpay({key_id:process.env.RAZORPAY_KEY_ID,key_secret:process.env.RAZORPAY_KEY_SECRET});
//  return json(await razorpay.orders.create({amount:99900,currency:"INR",receipt:`nm_${Date.now()}_${String(user._id).slice(-8)}`,notes:{userId:String(user._id),plan}}));
//  }catch(e){console.error("ORDER CREATE",e.message);return json({message:"Unable to create order"},500);}
// }
import Razorpay from "razorpay";
import { getAuthUser } from "@/lib/getAuthUser";
import { json, rateLimit } from "@/lib/apiProtection";

export const runtime = "nodejs";

const PLANS = {
  basic: {
    name: "NestMe Agent Plan",
    amount: 99900,
    currency: "INR",
  },
};

export async function POST(req) {
  try {
    /* ================= AUTHENTICATION ================= */

    const user = await getAuthUser(req);

    if (!user) {
      return json(
        { message: "Please login to continue" },
        401
      );
    }

    /* ================= ACCOUNT VALIDATION ================= */

    if (user.role === "admin") {
      return json(
        {
          message:
            "Administrator accounts cannot purchase agent subscriptions",
        },
        403
      );
    }

    /* ================= REQUEST VALIDATION ================= */

    const body = await req.json().catch(() => null);

    if (!body || typeof body.plan !== "string") {
      return json(
        { message: "Subscription plan is required" },
        400
      );
    }

    const plan = body.plan.trim().toLowerCase();

    if (!Object.hasOwn(PLANS, plan)) {
      return json(
        { message: "Invalid subscription plan" },
        400
      );
    }

    const selectedPlan = PLANS[plan];

    /* ================= RATE LIMIT ================= */

    const denied = await rateLimit(
      "razorpay-order",
      user._id,
      10
    );

    if (denied) return denied;

    /* ================= RAZORPAY CONFIG ================= */

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      console.error("Razorpay credentials are missing");

      return json(
        { message: "Payment gateway is not configured" },
        500
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    /* ================= CREATE ORDER ================= */

    const order = await razorpay.orders.create({
      amount: selectedPlan.amount,
      currency: selectedPlan.currency,

      receipt: `nm_${Date.now()}_${String(user._id).slice(-8)}`,

      notes: {
        userId: String(user._id),
        plan,
      },
    });

    console.log("RAZORPAY ORDER CREATED:", order.id);

    return json(order, 200);
  } catch (error) {
    console.error(
      "RAZORPAY ORDER CREATE:",
      error?.error?.description || error?.message
    );

    return json(
      { message: "Unable to create payment order" },
      500
    );
  }
}
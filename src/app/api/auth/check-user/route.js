import {emailAddress} from "@/lib/productionRules";
import {authRateLimit,json} from "@/lib/apiProtection";
import User from "@/models/User";
import connectDB from "@/lib/db";

export async function POST(req) {
  await connectDB();

  const email=emailAddress((await req.json()).email);if(!email)return json({message:"Invalid email"},400);
  const denied=await authRateLimit(req,"check-user",email,10);if(denied)return denied;

  const user = await User.findOne({ email });

  return Response.json({
    exists: !!user,
  });
}
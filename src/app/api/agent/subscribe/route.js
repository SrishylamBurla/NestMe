import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Subscription from "@/models/Subscription";
import AgentProfile from "@/models/AgentProfile";
import Property from "@/models/Property";
import { getAuthUser } from "@/lib/getAuthUser";

export async function POST(req) {
 const user=await getAuthUser(req);
 if(!user)return NextResponse.json({message:"Unauthorized"},{status:401});
 return NextResponse.json({message:"Complete a verified payment to activate an agent subscription"},{status:402});
}

export async function GET(req) {
  await connectDB();

  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json(
      { message: "Unauthorized" },
      { status: 401 }
    );
  }

  const subscription = await Subscription.findOne({
    user: user._id,
    status: 'active',
    endDate: {
      $gt: new Date()
    }
  }).sort({ createdAt: -1 });

  if (!subscription) {
    return NextResponse.json({
      subscription: null,
      isActive: false,
      daysRemaining: 0,
    });
  }

  const now = new Date();
  const end = new Date(subscription.endDate);

  const daysRemaining = Math.max(
    0,
    Math.ceil((end - now) / (1000 * 60 * 60 * 24))
  );

  return NextResponse.json({
    subscription,
    isActive: daysRemaining > 0,
    daysRemaining,
  });
}


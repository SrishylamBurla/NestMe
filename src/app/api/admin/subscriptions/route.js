import { adminOnly } from "@/lib/apiProtection";
import Subscription from "@/models/Subscription";
import connectDB from "@/lib/db"
import { NextResponse } from "next/server";

export async function GET(req) {
  const denied = await adminOnly(req); if (denied) return denied;
  await connectDB();
  const subscriptions = await Subscription.find().populate("user","name email phone role");
  return NextResponse.json({ subscriptions });
}

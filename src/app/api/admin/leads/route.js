import { adminOnly } from "@/lib/apiProtection";
import Lead from "@/models/Lead";
import connectDB from "@/lib/db"
import { NextResponse } from "next/server";
import "@/models/AgentProfile"
import "@/models/Property"
import "@/models/User"


export async function GET(req) {
  const denied = await adminOnly(req); if (denied) return denied;
  await connectDB();
  const leads = await Lead.find().populate("property agent").populate("user","name email phone avatar role");
  return NextResponse.json({ leads });
}

import { adminOnly } from "@/lib/apiProtection";
import AgentProfile from "@/models/AgentProfile";
import connectDB from "@/lib/db"
import { NextResponse } from "next/server";

export async function GET(req) {
  const denied = await adminOnly(req); if (denied) return denied;
  await connectDB();
  const agents = await AgentProfile.find().populate("user", "name email");
  return NextResponse.json({ agents });
}

export async function PUT(req) {
  const denied = await adminOnly(req); if (denied) return denied;
  const { agentId, verified } = await req.json();
  if (typeof verified !== "boolean" || typeof agentId !== "string" || !/^[a-f0-9]{24}$/i.test(agentId)) return NextResponse.json({message:"Invalid agent update"},{status:400});
  await AgentProfile.findByIdAndUpdate(agentId, { verified });
  return NextResponse.json({ message: "Agent updated" });
}

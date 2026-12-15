import { adminOnly } from "@/lib/apiProtection";
import connectDB from "@/lib/db";
import User from "@/models/User";
import { NextResponse } from "next/server";

export async function GET(req) {
  const denied = await adminOnly(req); if (denied) return denied;
  await connectDB();
  const users = await User.find().select("name email phone role avatar accountStatus isVerified createdAt updatedAt propertiesPosted");
  return NextResponse.json({ users });
}

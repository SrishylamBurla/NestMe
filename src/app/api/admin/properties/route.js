import { getAuthUser } from "@/lib/getAuthUser";
import Property from "@/models/Property";
import connectDB from "@/lib/db";
import { NextResponse } from "next/server";


export async function GET(req) {
  await connectDB();
  const user = await getAuthUser(req);
  if (!user || user.role !== "admin") return NextResponse.json({message:"Admin access required"}, {status:user?403:401});
  const properties = await Property.find().populate("owner", "name email avatar phone role").populate("agent");
  return NextResponse.json({ properties });
}

import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Property from "@/models/Property";

export async function GET(req, context) {
  await connectDB();

  const { userId } = await context.params;

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return Response.json({ message: "Invalid user ID" }, { status: 400 });
  }

  const properties = await Property.find({
    owner: userId,
    approvalStatus: "approved", listingStatus:"available", // 🔥 only public listings
  })
    .sort({ createdAt: -1 })
    .lean();

  return Response.json({ properties });
}
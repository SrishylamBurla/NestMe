import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Lead from "@/models/Lead";
import Property from "@/models/Property"
import User from "@/models/Property"
import AgentProfile from "@/models/AgentProfile";
import { getAuthUser } from "@/lib/getAuthUser";

export async function PUT(req, context) {
  try {
    await connectDB();

    const user = await getAuthUser(req);

    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { leadId } = await context.params;
    const { status } = await req.json();

    if (!mongoose.Types.ObjectId.isValid(leadId)) {
      return NextResponse.json({ message: "Invalid lead id" }, { status: 400 });
    }

    // IMPORTANT: populate property
    const lead = await Lead.findById(leadId)
      .populate("user", "name email")
      .populate("property", "priceLabel priceValue city owner")
      .populate({
        path: "agent",
        populate: {
          path: "user",
          select: "name email phone",
        },
      });

    if (!lead) {
      return NextResponse.json({ message: "Lead not found" }, { status: 404 });
    }

    //  Agent check
    const isAgent =
      user.role==="agent" && user.agentProfileId &&
      user.agentProfileId.toString() === String(lead.agent?._id);

    //  Owner check
    const isOwner = lead.property?.owner?.toString() === user._id.toString();

    if (!isAgent && !isOwner) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 403 });
    }

    if(!["new","contacted","closed","rejected"].includes(status))return NextResponse.json({message:"Invalid lead status"},{status:400});
    lead.status = status;
    await lead.save();

    return NextResponse.json({
      message: "Status updated",
      lead,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

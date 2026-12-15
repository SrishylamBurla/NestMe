// app/api/auth/me/route.js

import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import User from "@/models/User";
import AgentProfile from "@/models/AgentProfile";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import Subscription from "@/models/Subscription";

export async function GET(req) {
  try {
    await connectDB();

    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value || req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];

    // 🔥 consistent response
    if (!token) {
      return NextResponse.json({ user: null });
    }

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return NextResponse.json({ user: null });
    }

    const user = await User.findById(decoded.id);

    if (!user || (user.accountStatus && user.accountStatus!=="active")) {
      return NextResponse.json({ user: null });
    }

    const subscription = await Subscription.findOne({
      user: user._id,
    });

    if (
      subscription &&
      subscription.endDate &&
      new Date(subscription.endDate) < new Date()
    ) {
      subscription.status = "expired";
      await subscription.save();

      if (user.role === "agent") {
        user.role = "user";
        await user.save();
      }
    }

    let agentProfileId = null;

    if (user.role === "agent") {
      const profile = await AgentProfile.findOne({ user: user._id }).select("_id");
      agentProfileId = profile?._id || null;
    }

    const userData = user.toObject();

    // Never send the password to the frontend
    for (const key of ["password","resetToken","resetTokenExpiry","resetOTP","resetOTPExpiry","emailVerificationOTP","emailVerificationExpiry","phoneOTP","phoneOTPExpiry","fcmTokens","pushTokens"]) delete userData[key];

    // Tell the frontend whether the user has a password
    userData.hasPassword = !!user.password;

    return NextResponse.json({
      user: {
        ...userData,
        agentProfileId,
      },
    });

  } catch (err) {
    console.error("ME API ERROR:", err);

    return NextResponse.json(
      { message: "Server error" },
      { status: 500 }
    );
  }
}
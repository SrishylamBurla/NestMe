import { emailAddress,accountActive } from "@/lib/productionRules";
import { authRateLimit } from "@/lib/apiProtection";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import connectDB from "@/lib/db";
import User from "@/models/User";
import AgentProfile from "@/models/AgentProfile";

export async function POST(req) {
  try {
    await connectDB();

    const { email:rawEmail, password } = await req.json();
    const email=emailAddress(rawEmail);

    if (!email || typeof password!=="string" || !password || Buffer.byteLength(password)>72) {
      return NextResponse.json(
        { message: "Email and password required" },
        { status: 400 },
      );
    }

    const limited=await authRateLimit(req,"login",email); if(limited)return limited;
    const user = await User.findOne({ email });

    if (!accountActive(user)) {
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401 },
      );
    }

    if (!user.password) {
      return NextResponse.json(
        {
          message:
            "This account uses Google Sign-In. Please continue with Google or set a password.",
        },
        { status: 400 },
      );
    }

    let agentProfileId = null;

    if (user && user.role === "agent") {
      const profile = await AgentProfile.findOne({ user: user._id }).select(
        "_id",
      );
      agentProfileId = profile?._id || null;
    }

    if (!user) {
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401 },
      );
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401 },
      );
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    const response = NextResponse.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        agentProfileId,
      },
    });

    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "development" ? false : true,
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    

    return response;


  } catch (error) {
    console.error("LOGIN ERROR:", error);

    return NextResponse.json(
      {
        message: "Login failed",
      },
      { status: 500 },
    );
  }
}

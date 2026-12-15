import { getAuthUser } from "@/lib/getAuthUser";
import { NextResponse } from "next/server";
import { sendNotification } from "@/lib/socket";

export async function POST(req) {
  const authUser = await getAuthUser(req);
  if (!authUser || authUser.role !== "admin") return NextResponse.json({message:"Forbidden"},{status:403});
  const { userId } = await req.json();

  sendNotification(userId, {
    title: "Test Notification",
    message: "Socket is working!",
    type: "test",
    createdAt: new Date(),
  });

  return NextResponse.json({
    success: true,
    message: "Notification sent",
  });
}

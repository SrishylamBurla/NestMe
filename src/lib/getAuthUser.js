import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import connectDB from "@/lib/db";
import User from "@/models/User";

export async function getAuthUser(req) {
  await connectDB();
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value || req?.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) return null;

  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    return user;
  } catch (err) {
    return null;
  }
}

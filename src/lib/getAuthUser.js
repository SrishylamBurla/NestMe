import { cookies } from "next/headers";
import connectDB from "@/lib/db";
import User from "@/models/User";
import Subscription from "@/models/Subscription";
import { sessionClaims,validSession } from "@/lib/sessionIdentity";
import { activeSubscriptionQuery } from "@/lib/securityRules";
export async function getAuthUser(req) {
  const auth=req?.headers?.get("authorization");
  if(req && !auth && !["GET","HEAD","OPTIONS"].includes(req.method)) {
    const origin=req.headers.get("origin");
    if(origin&&origin!==new URL(req.url).origin&&origin!==process.env.NEXT_PUBLIC_APP_URL)return null;
  }
  const token=auth?.match(/^Bearer\s+(.+)$/i)?.[1]||(await cookies()).get("token")?.value;
  const claims=sessionClaims(token);
  if(!claims)return null;
  await connectDB();
  const user=await User.findById(claims.id);
  if(!validSession(user,claims))return null;
  if(user.role==="agent" && !await Subscription.exists(activeSubscriptionQuery(user._id))){
    // Authorize using effective role without persisting a read-time downgrade that could race renewal.
    user.role="user";user.unmarkModified("role");
  }
  return user;
}

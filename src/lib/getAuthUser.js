import { activity } from "./securityEvents.js";
import { requestSessionToken } from "@/lib/requestSession";
import { isTrustedWrite } from "@/lib/requestSecurity";
import { isSessionRevoked } from "@/lib/sessionRevocation";
import connectDB from "@/lib/db";
import User from "@/models/User";
import Subscription from "@/models/Subscription";
import { sessionClaims,validSession } from "@/lib/sessionIdentity";
import { activeSubscriptionQuery } from "@/lib/securityRules";
export async function getAuthUser(req) {
  if(!isTrustedWrite(req))return null;
  const token=await requestSessionToken(req);
  const claims=sessionClaims(token);
  if(!claims)return null;
  await connectDB();
  const user=await User.findById(claims.id);
  if(!validSession(user,claims)||await isSessionRevoked(token))return null;
  if(!await activity(req,user,token,claims))return null;
  user.$locals.factor=claims.factor;
  if(user.role==="agent" && !await Subscription.exists(activeSubscriptionQuery(user._id))){
    // Authorize using effective role without persisting a read-time downgrade that could race renewal.
    user.role="user";user.unmarkModified("role");
  }
  return user;
}

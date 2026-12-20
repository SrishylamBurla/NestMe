import SecurityEvent from "@/models/SecurityEvent";
import { json, apiFailure } from "@/lib/apiProtection";
import { clearSessionCookie, sessionClaims } from "@/lib/sessionIdentity";
import { requestSessionToken } from "@/lib/requestSession";
import { requireTrustedWrite, readBearer, ApiError } from "@/lib/requestSecurity";
import { revokeSession, sessionKey } from "@/lib/sessionRevocation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    requireTrustedWrite(req);
    const bearer = readBearer(req.headers);
    if (bearer.supplied && !bearer.token) throw new ApiError("Invalid authorization header", 401);
    const token = await requestSessionToken(req);
    const claims = sessionClaims(token);
    if (claims) {
      await revokeSession(token, claims);
      await SecurityEvent.updateOne({_id:sessionKey(token),kind:"session"},{$set:{endedAt:new Date()}});
      // Immediate disconnect in a custom server; other instances also check
      // revocation during their existing periodic session validation.
      try { global.io?.in("session:" + sessionKey(token)).disconnectSockets(true); }
      catch (error) { console.error("Socket disconnect failed", error?.name); }
    }
    return clearSessionCookie(json({ message: "Logged out" }));
  } catch (error) { return apiFailure(error); }
}

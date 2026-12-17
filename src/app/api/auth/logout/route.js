import { json } from "@/lib/apiProtection";
import { clearSessionCookie } from "@/lib/sessionIdentity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  return clearSessionCookie(json({ message: "Logged out" }));
}

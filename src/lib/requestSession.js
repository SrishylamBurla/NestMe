import { cookies } from "next/headers";
import { readBearer } from "./requestSecurity.js";

export async function requestSessionToken(req) {
  const bearer = readBearer(req?.headers);
  // Never fall back to cookies after a malformed or unsuccessful explicit
  // authorization header; bearer and cookie identities cannot be confused.
  if (bearer.supplied) return bearer.token;
  return (await cookies()).get("token")?.value || null;
}

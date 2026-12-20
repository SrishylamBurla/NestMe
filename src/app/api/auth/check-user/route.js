import { json } from "@/lib/apiProtection";
export function POST() {
  return json({message:"Choose Sign in or Create account.",code:"USE_AUTH_FLOW"},410);
}

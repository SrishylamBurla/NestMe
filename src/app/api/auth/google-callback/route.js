import { json } from "@/lib/apiProtection";
// The legacy callback did not implement OAuth state validation. Current web login uses Firebase ID tokens.
export const GET=()=>json({message:"Legacy Google sign-in has been retired. Use NestMe sign-in."},410);

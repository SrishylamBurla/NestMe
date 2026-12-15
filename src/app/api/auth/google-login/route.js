import { firebaseLogin } from "@/lib/firebaseSession";
import { json } from "@/lib/apiProtection";
export const POST=firebaseLogin("google.com");
export function GET(){return json({message:"Use verified Google sign-in"},405);}

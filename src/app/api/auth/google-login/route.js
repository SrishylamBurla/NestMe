import { providerLogin } from "@/lib/providerLogin";
import { json } from "@/lib/apiProtection";
export const POST=req=>providerLogin(req,"google.com");
export const GET=()=>json({message:"Use verified Google sign-in"},405,{"Allow":"POST"});

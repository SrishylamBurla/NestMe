import {json} from "@/lib/apiProtection";
export function GET(){return json({message:"Legacy OAuth callback retired. Use NestMe Google sign-in."},410);}

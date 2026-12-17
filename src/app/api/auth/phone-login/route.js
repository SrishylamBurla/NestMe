import { providerLogin } from "@/lib/providerLogin";
export const POST=req=>providerLogin(req,"phone");

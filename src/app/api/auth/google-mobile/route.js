import { providerLogin } from "@/lib/providerLogin";
export const POST=req=>providerLogin(req,"google.com",{nativeGoogle:true});

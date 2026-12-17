import { createHmac } from "node:crypto";
import { safeEqual,normalizeEmail } from "./securityRules.js";
export function emailLinkToken(action,email){
 if(!process.env.JWT_SECRET||!normalizeEmail(email))return "";
 return createHmac("sha256",process.env.JWT_SECRET).update("email:"+action+":"+normalizeEmail(email)).digest("hex");
}
export function verifyEmailLink(action,email,token){
 return !!token&&safeEqual(emailLinkToken(action,email),token);
}

import EmailLog from "@/models/EmailLog";
import { verifyEmailLink } from "@/lib/emailLinks";
import connectDB from "@/lib/db";
import { rateLimit,clientKey } from "@/lib/apiProtection";
export async function GET(req){
 const params=new URL(req.url).searchParams,email=params.get("email");
 if(verifyEmailLink("track",email,params.get("token"))){
  try{const denied=await rateLimit("email-track",clientKey(req),120,60);if(!denied){await connectDB();await EmailLog.create({email,openedAt:new Date()});}}catch{}
 }
 return new Response(Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==","base64"),{headers:{"Content-Type":"image/gif","Cache-Control":"no-store"}});
}

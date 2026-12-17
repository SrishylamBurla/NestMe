import connectDB from "@/lib/db";
import User from "@/models/User";
import { verifyEmailLink } from "@/lib/emailLinks";
import { normalizeEmail } from "@/lib/securityRules";
import { json } from "@/lib/apiProtection";
export async function GET(req){
 const params=new URL(req.url).searchParams,email=normalizeEmail(params.get("email")),token=params.get("token");
 if(!verifyEmailLink("unsubscribe",email,token))return json({message:"Invalid unsubscribe link"},400);
 await connectDB();
 await User.updateOne({email},{$set:{emailSubscribed:false}});
 return new Response("You have unsubscribed from NestMe marketing emails.",{headers:{"Cache-Control":"no-store","Content-Type":"text/plain; charset=utf-8"}});
}

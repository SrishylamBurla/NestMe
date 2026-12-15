import User from "@/models/User";
import {getAuthUser} from "@/lib/getAuthUser";
import {json,rateLimit} from "@/lib/apiProtection";
export async function POST(req){
 const user=await getAuthUser(req);if(!user)return json({message:"Unauthorized"},401);
 const {token,userId}=await req.json();if(typeof token!=="string"||token.length>4096||!token.trim()||(userId&&String(userId)!==String(user._id)))return json({message:"Invalid token"},400);
 const denied=await rateLimit("push-token",user._id,20);if(denied)return denied;
 await User.updateOne({_id:user._id},{$addToSet:{pushTokens:token}});
 return json({success:true});
}

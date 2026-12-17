import User from "@/models/User";
import { protectedRoute,readJson,json,rateLimit } from "@/lib/apiProtection";
export const POST=protectedRoute(async(req,ctx,user)=>{
 const {token,userId}=await readJson(req);
 if(typeof token!=="string"||!token||token.length>4096)return json({message:"Valid device token required"},400);
 if(userId&&String(userId)!==String(user._id))return json({message:"Forbidden"},403);
 const denied=await rateLimit("push-token",user._id,30);if(denied)return denied;
 // Remove token from other accounts before attaching to the authenticated caller (shared device).
 await User.updateMany({_id:{$ne:user._id},pushTokens:token},{$pull:{pushTokens:token}});
 await User.updateOne({_id:user._id},{$addToSet:{pushTokens:token}});
 return json({success:true});
});

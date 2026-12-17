import User from "@/models/User";
import { protectedRoute,readJson,json,rateLimit } from "@/lib/apiProtection";
export const POST=protectedRoute(async(req,ctx,user)=>{
 const {fcmToken}=await readJson(req);
 if(typeof fcmToken!=="string"||!fcmToken||fcmToken.length>4096)return json({message:"Valid FCM token required"},400);
 const denied=await rateLimit("fcm-token",user._id,30);if(denied)return denied;
 await User.updateMany({_id:{$ne:user._id},fcmTokens:fcmToken},{$pull:{fcmTokens:fcmToken}});
 await User.updateOne({_id:user._id},{$addToSet:{fcmTokens:fcmToken}});
 return json({success:true,message:"FCM token saved"});
});

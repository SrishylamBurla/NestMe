import Notification from "@/models/Notification";
import { protectedRoute,json } from "@/lib/apiProtection";
export const PUT=protectedRoute(async(req,ctx,user)=>{
 await Notification.updateMany({user:user._id,isRead:false},{$set:{isRead:true}});
 return json({success:true});
});

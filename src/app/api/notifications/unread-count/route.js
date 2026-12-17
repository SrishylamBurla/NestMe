import Notification from "@/models/Notification";
import { protectedRoute,json } from "@/lib/apiProtection";
export const GET=protectedRoute(async(req,ctx,user)=>json({count:await Notification.countDocuments({user:user._id,isRead:false})}));

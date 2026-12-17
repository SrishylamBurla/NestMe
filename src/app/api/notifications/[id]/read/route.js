import Notification from "@/models/Notification";
import { protectedRoute,json } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
export const PUT=protectedRoute(async(req,{params},user)=>{
 const {id}=await params;
 if(!validObjectId(id))return json({message:"Invalid notification"},400);
 const note=await Notification.findOneAndUpdate({_id:id,user:user._id},{$set:{isRead:true}},{new:true});
 return note?json({success:true}):json({message:"Notification not found"},404);
});

import Notification from "@/models/Notification";
import {getAuthUser} from "@/lib/getAuthUser";
import {json} from "@/lib/apiProtection";
export async function PUT(req,{params}){
 try{
 const user=await getAuthUser(req);if(!user)return json({message:"Unauthorized"},401);
 const {id}=await params;if(!/^[a-f0-9]{24}$/i.test(id))return json({message:"Invalid notification"},400);
 const result=await Notification.updateOne({_id:id,user:user._id},{$set:{isRead:true}});
 return result.matchedCount?json({success:true}):json({message:"Notification not found"},404);
 }catch(e){console.error("MARK READ",e.message);return json({message:"Unable to update notification"},500);}
}

import Lead from "@/models/Lead";
import AgentProfile from "@/models/AgentProfile";
import { protectedRoute,json } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
export const GET=protectedRoute(async(req,{params},user)=>{
 const {id}=await params;if(!validObjectId(id))return json({message:"Invalid agent"},400);
 if(user.role!=="admin"&&!await AgentProfile.exists({_id:id,user:user._id}))return json({message:"Forbidden"},403);
 return json({leads:await Lead.find({agent:id}).populate("property","title city images").populate("user","name email phone").sort({createdAt:-1}).lean().maxTimeMS(8000)});
},["agent","admin"]);

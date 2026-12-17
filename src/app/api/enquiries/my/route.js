import Lead from "@/models/Lead";
import { protectedRoute,json } from "@/lib/apiProtection";
export const GET=protectedRoute(async(req,ctx,user)=>json({enquiries:await Lead.find({user:user._id}).populate("property","title images city").populate({path:"agent",select:"designation user",populate:{path:"user",select:"name avatar"}}).sort({createdAt:-1}).lean().maxTimeMS(8000)}));

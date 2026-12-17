import Lead from "@/models/Lead";
import { protectedRoute,json } from "@/lib/apiProtection";
export const GET=protectedRoute(async(req,ctx,user)=>json({leads:await Lead.find({user:user._id}).populate("property","title city images").populate("agent","designation user").sort({createdAt:-1}).lean().maxTimeMS(8000)}));

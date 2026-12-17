import Property from "@/models/Property";
import { protectedRoute,json } from "@/lib/apiProtection";
export const GET=protectedRoute(async(req,ctx,user)=>json({properties:await Property.find({owner:user._id}).sort({createdAt:-1}).lean().maxTimeMS(8000)}));

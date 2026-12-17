import Lead from "@/models/Lead";
import "@/models/AgentProfile";
import "@/models/Property";
import "@/models/User";
import { protectedRoute,json } from "@/lib/apiProtection";
export const GET=protectedRoute(async()=>json({leads:await Lead.find().populate("property","title city state").populate("agent","designation user").populate("user","name email phone").sort({createdAt:-1}).lean().maxTimeMS(8000)}),["admin"]);

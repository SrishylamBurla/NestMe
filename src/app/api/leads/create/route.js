import { protectedRoute,json } from "@/lib/apiProtection";
import { submitLead } from "@/lib/leadSubmission";
export const POST=protectedRoute(async(req,ctx,user)=>json({lead:await submitLead(req,user)},201));

import User from "@/models/User";
import { protectedRoute,json } from "@/lib/apiProtection";
import { PUBLIC_USER_FIELDS } from "@/lib/securityRules";
export const GET=protectedRoute(async()=>json({users:await User.find().select(PUBLIC_USER_FIELDS).sort({createdAt:-1}).lean().maxTimeMS(8000)}),["admin"]);

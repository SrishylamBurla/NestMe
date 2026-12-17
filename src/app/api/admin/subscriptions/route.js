import Subscription from "@/models/Subscription";
import "@/models/User";
import { protectedRoute,json } from "@/lib/apiProtection";
export const GET=protectedRoute(async()=>json({subscriptions:await Subscription.find().populate("user","name email role accountStatus").sort({createdAt:-1}).lean().maxTimeMS(8000)}),["admin"]);

import AgentProfile from "@/models/AgentProfile";
import { protectedRoute,json,readJson } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
export const GET=protectedRoute(async()=>json({agents:await AgentProfile.find().populate("user","name email avatar role accountStatus").lean().maxTimeMS(8000)}),["admin"]);
export const PUT=protectedRoute(async(req)=>{
 const {agentId,verified}=await readJson(req);
 if(!validObjectId(agentId)||typeof verified!=="boolean")return json({message:"Invalid agent or verification status"},400);
 if(!await AgentProfile.findByIdAndUpdate(agentId,{$set:{verified}}))return json({message:"Agent not found"},404);
 return json({message:"Agent updated"});
},["admin"]);

import { signInMethods } from "@/lib/linkIdentity";
import { getAuthUser } from "@/lib/getAuthUser";
import { json,apiFailure } from "@/lib/apiProtection";
import { PUBLIC_USER_FIELDS } from "@/lib/securityRules";
import AgentProfile from "@/models/AgentProfile";
export async function GET(req){
  try{
    const user=await getAuthUser(req);if(!user)return json({user:null});
    const safe=Object.fromEntries(PUBLIC_USER_FIELDS.split(" ").filter(key=>user[key]!==undefined).map(key=>[key,user[key]]));
    const profile=user.role==="agent"?await AgentProfile.findOne({user:user._id}).select("_id"):null;
    return json({user:{...safe,_id:user._id,agentProfileId:profile?._id||null,hasPassword:!!user.password,signInMethods:signInMethods(user)}});
  }catch(e){return apiFailure(e);}
}

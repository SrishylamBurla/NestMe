import { authenticated,response } from "@/lib/savedSearchApi";
import { ensureAlertProfile,checkAlerts } from "@/lib/propertyAlerts";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
export const POST=authenticated(async(req,ctx,user)=>{
  await ensureAlertProfile(user._id);
  const result=await checkAlerts({user:user._id,manual:true});
  return response(result.checked?result:{...result,message:"A check is already running or was completed in the last minute."});
});

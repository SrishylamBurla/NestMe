import {deliverScheduledPush} from "@/lib/scheduledPush";
import { timingSafeEqual } from "node:crypto";
import connectDB from "@/lib/db";
import {checkVisitReminders} from "@/lib/siteVisitApi";
import { checkAlerts } from "@/lib/propertyAlerts";
import { response } from "@/lib/savedSearchApi";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req) {
  const secret=process.env.CRON_SECRET;
  const token=req.headers.get("authorization")||"";
  if(!secret||secret.length<24) return response({message:"Scheduler not configured"},503);
  const expected=Buffer.from(`Bearer ${secret}`), supplied=Buffer.from(token);
  if(expected.length!==supplied.length||!timingSafeEqual(expected,supplied)) return response({message:"Unauthorized"},401);
  try {
    await connectDB();
    const deadline=Date.now()+35000;
    const visitReminders=await checkVisitReminders();
    let profilesChecked=0;
    while(profilesChecked<10&&Date.now()<deadline){const result=await checkAlerts();if(!result.checked)break;profilesChecked++;}
    let push;try{push=await deliverScheduledPush(deadline+5000);}catch(e){console.error("PUSH WORKER",e.message);push={error:"Push delivery unavailable"};}
    return response({checked:profilesChecked>0,profilesChecked,visitReminders,push});
  } catch(e) {
    console.error("PROPERTY ALERT CRON:",e);
    return response({message:"Alert check failed"},500);
  }
}

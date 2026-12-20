import { emailLinkToken } from "@/lib/emailLinks";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import Delivery from "@/models/RenewalDelivery";
import User from "@/models/User";
import Subscription from "@/models/Subscription";
import { messaging } from "@/lib/firebaseAdmin";
import { currentTarget, failureState, renewalEmail } from "@/lib/renewalDeliveryRules";
import { renewalNotice, renewalStage } from "@/lib/renewalTiming";

async function send(job,target,note) {
  if (job.channel==="push") {
    // Keep lock-screen content generic, including on previously registered devices.
    return messaging.send({token:target,
      notification:{title:"NestMe",body:"Open NestMe to review your agent plan."},
      data:{url:"/subscribe",type:"renewal"},
      android:{ttl:3600000},apns:{headers:{"apns-expiration":String(Math.floor(Date.now()/1000)+3600)}}});
  }
  const user=process.env.EMAIL_USER, pass=process.env.EMAIL_PASS;
  if(!user || !pass) throw Error("Email not configured");
  const mail=renewalEmail(note,process.env.NEXT_PUBLIC_APP_URL,target,emailLinkToken("unsubscribe",target));
  const smtp=nodemailer.createTransport({service:"gmail",auth:{user,pass},
    connectionTimeout:5000,greetingTimeout:5000,socketTimeout:8000});
  const result=await smtp.sendMail({...mail,from:{name:"NestMe",address:user},to:{address:target,name:""},
    messageId:"<"+job._id+"@nestme.in>"});
  if (!result.accepted?.length) throw Error("Email rejected");
}

export async function handle(job) {
  const [owner,latest]=await Promise.all([
    User.findById(job.user).select("role accountStatus email isVerified emailSubscribed fcmTokens").lean(),
    Subscription.findOne({user:job.user}).sort({createdAt:-1,_id:-1}).lean(),
  ]);
  const now=new Date();
  const target=currentTarget(job,owner,latest,now);
  if (!target) return {state:"skipped",reason:"no-longer-eligible",dueAt:null};
  const note=renewalNotice(latest,renewalStage(latest.endDate,now));
  try {
    await send(job,target,note);
    return {state:"accepted",acceptedAt:new Date(),reason:"provider-accepted",dueAt:null};
  } catch(error) {
    const result=failureState(error,job.attempts,new Date());
    if (result.reason==="invalid-token" && job.channel==="push") {
      await User.updateOne({_id:job.user},{$pull:{fcmTokens:target}}).catch(()=>{});
    }
    return result;
  }
}

export async function drainDeliveries(deadline) {
  const stats={accepted:0,failed:0,retry:0,skipped:0};
  await Delivery.updateMany({state:"sending",attempts:{$gte:3},dueAt:{$lte:new Date()}},
    {$set:{state:"failed",reason:"lease-expired",dueAt:null},$unset:{lease:1}});
  async function worker(){
    while(Date.now()<deadline){
      const lease=randomUUID();
      const job=await Delivery.findOneAndUpdate({
        state:{$in:["queued","retry","sending"]},dueAt:{$lte:new Date()},attempts:{$lt:3},
      },{$inc:{attempts:1},$set:{state:"sending",lease,dueAt:new Date(Date.now()+120000)}},
      {sort:{dueAt:1},returnDocument:"after"}).lean();
      if (!job) return;
      let outcome;
      try { outcome=await handle(job); }
      catch(error) { outcome=failureState(error,job.attempts,new Date()); }
      const saved=await Delivery.updateOne({_id:job._id,lease},{$set:outcome,$unset:{lease:1}});
      if(saved.modifiedCount) stats[outcome.state]++;
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  stats.more=Boolean(await Delivery.exists({state:{$in:["queued","retry"]},dueAt:{$lte:new Date()}}));
  return stats;
}

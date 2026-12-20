const DAY = 86400000;
const IST = 19800000;
const day = time => Math.floor((time + IST) / DAY);
const midnight = date => date * DAY - IST;

export function reminderHorizon(now) {
  return new Date(midnight(day(+now) + 8));
}

// A late run sends only the most useful current reminder, never a backlog.
export function renewalStage(endDate, now) {
  const end = +endDate;
  if (!Number.isFinite(end) || !Number.isFinite(+now)) throw new Error("Invalid subscription date");
  if (end <= +now) return { stage:"expired", days:0, next:null };
  const days = day(end) - day(+now);
  if (days > 7) return null;
  const stage = days > 3 ? "7d" : days > 1 ? "3d" : "1d";
  const next = stage === "1d" ? end : midnight(day(end) - (stage === "7d" ? 3 : 1));
  return { stage, days, next:new Date(next) };
}

export function renewalNotice(plan, timing) {
  const { stage, days } = timing;
  const expired = stage === "expired";
  const when = new Intl.DateTimeFormat("en-IN", {
    timeZone:"Asia/Kolkata", day:"numeric", month:"short", year:"numeric",
    hour:"numeric", minute:"2-digit", hour12:true,
  }).format(plan.endDate) + " IST";
  const remaining = days === 0 ? "today" : days === 1 ? "tomorrow" : "in "+days+" days";
  return {
    user:plan.user, entityId:plan._id, type:"system", link:"/subscribe",
    alertKey:"renewal:"+plan._id+":"+Number(plan.endDate)+":"+stage,
    priority:expired || days <= 1 ? "high" : "medium",
    title:expired ? "Your agent plan has expired" : "Agent plan ends "+remaining,
    message:expired
      ? "Your plan ended on "+when+". Your listings are saved. The free plan allows one listing. Renew to restore unlimited posting and your agent dashboard."
      : "Your access ends on "+when+". Renew early to keep your remaining time and continue posting without a limit.",
  };
}

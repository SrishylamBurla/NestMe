import { createHash, timingSafeEqual } from "node:crypto";

export const BASIC_PLAN = Object.freeze({plan:"basic",price:999,razorpayAmount:99900,stripeAmount:1200});
export const PUBLIC_USER_FIELDS = "name email phone avatar role agentProfileId accountStatus isVerified loginProvider propertiesPosted emailSubscribed createdAt updatedAt";
export const ACTIVE_ACCOUNT = user => !!user && (!user.accountStatus || user.accountStatus === "active");
export const validObjectId = value => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
export function normalizeEmail(value) {
  if(typeof value!=="string") return null;
  const result=value.trim().toLowerCase();
  return result.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)?result:null;
}
export function validPassword(value) {
  return typeof value==="string" && value.length>=8 && Buffer.byteLength(value,"utf8")<=72;
}
export function verifiedPhone(value) {
  if(typeof value!=="string" || !/^\+91[6-9]\d{9}$/.test(value)) return null;
  return value.slice(-10);
}
export function activeSubscriptionQuery(user,now=new Date()) {
  return {user,status:"active",endDate:{$gt:now}};
}
export function listingAllowed(user, subscription, count) {
  return ACTIVE_ACCOUNT(user) && (user.role==="admin" || (user.role==="agent" && !!subscription) || count<1);
}
// Only call with an authenticated account whose agent role has already been
// checked against its active subscription by getAuthUser.
export function listingAccessFor(user, count) {
  const role = user.role;
  const unlimited = role === "agent" || role === "admin";
  return {
    role,
    count,
    limit: unlimited ? null : 1,
    remaining: unlimited ? null : Math.max(0, 1 - count),
    canPost: listingAllowed(user, role === "agent", count),
  };
}
export function publicPropertyAccess(property,user,agentOwnerId) {
  if(!property) return false;
  if(property.approvalStatus==="approved") return true;
  return !!user && (user.role==="admin" || String(property.owner?._id ?? property.owner)===String(user._id) || (!!agentOwnerId && String(agentOwnerId)===String(user._id)));
}
export function digest(value) {return createHash("sha256").update(String(value)).digest("hex");}
export function safeEqual(a,b) {
  if(typeof a!=="string"||typeof b!=="string") return false;
  const aa=Buffer.from(a),bb=Buffer.from(b);
  return aa.length===bb.length && timingSafeEqual(aa,bb);
}
export function validRazorpayPayment(order,payment,userId) {
  return !!order && !!payment && String(order.user)===String(userId) &&
    order.provider==="razorpay" && order.plan===BASIC_PLAN.plan && order.amount===BASIC_PLAN.razorpayAmount && order.currency==="INR" &&
    payment.order_id===order.externalId && payment.status==="captured" && !payment.amount_refunded && !payment.refund_status && payment.amount===order.amount && payment.currency===order.currency && typeof payment.id==="string";
}
export function validStripePayment(order,session,userId) {
  return !!order && !!session && String(order.user)===String(userId) &&
    order.provider==="stripe" && order.plan===BASIC_PLAN.plan && order.amount===BASIC_PLAN.stripeAmount && order.currency==="usd" &&
    session.id===order.externalId && session.mode==="payment" && session.payment_status==="paid" && session.status==="complete" &&
    session.amount_total===order.amount && session.currency===order.currency &&
    session.metadata?.userId===String(userId) && session.metadata?.plan===order.plan && typeof session.payment_intent==="string";
}

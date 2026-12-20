import mongoose from "mongoose";
import { protectedRoute, json, rateLimit, readJson, ApiError } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { validateSupportMessage } from "@/lib/supportInput";
import SupportTicket from "@/models/SupportTicket";
import SupportMessage from "@/models/SupportMessage";

export function supportReplyRoute({ admin = false, status = 201, populate = true } = {}) {
  return protectedRoute(async (req, context, user) => {
    const { id } = await context.params;
    if (!validObjectId(id)) throw new ApiError("Invalid ticket ID");
    const denied = await rateLimit(admin ? "support-admin-reply" : "support-customer-reply", user._id, admin ? 120 : 60);
    if (denied) return denied;
    const { message, attachments } = validateSupportMessage(await readJson(req, 24576));
    const reply = await mongoose.connection.transaction(async session => {
      const ticket = await SupportTicket.findOne(admin ? { _id: id } : { _id: id, user: user._id }).session(session);
      if (!ticket) throw new ApiError("Ticket not found", 404);
      if (ticket.status === "closed") throw new ApiError("Ticket is closed");
      ticket.lastMessage = message;
      ticket.lastMessageAt = new Date();
      ticket.status = "waiting";
      if (admin) {
        ticket.unreadUser += 1;
        if (!ticket.assignedTo) ticket.assignedTo = user._id;
      } else ticket.unreadAdmin += 1;
      await ticket.save({ session });
      const [created] = await SupportMessage.create([{
        ticket: ticket._id, sender: user._id, senderRole: admin ? "admin" : user.role, message, attachments,
      }], { session });
      return created;
    });
    reply.$session(null);
    if (populate) await reply.populate("sender", "name avatar role");
    return json({ success: true, message: reply }, status);
  }, admin ? ["admin"] : ["user", "agent"]);
}

import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { protectedRoute, json, rateLimit, readJson } from "@/lib/apiProtection";
import { validateTicketInput } from "@/lib/supportInput";
import SupportTicket from "@/models/SupportTicket";
import SupportMessage from "@/models/SupportMessage";

const roles = ["user", "agent"];

export const POST = protectedRoute(async (req, _ctx, user) => {
  const denied = await rateLimit("support-ticket", user._id, 10);
  if (denied) return denied;
  const { subject, category, priority, message, attachments } = validateTicketInput(await readJson(req, 24576));
  const ticket = await mongoose.connection.transaction(async session => {
    const [created] = await SupportTicket.create([{
      ticketNumber: `NM-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 8)}`,
      user: user._id, createdByRole: user.role, subject, category, priority,
      lastMessage: message, lastMessageAt: new Date(), unreadAdmin: 1, unreadUser: 0,
    }], { session });
    await SupportMessage.create([{
      ticket: created._id, sender: user._id, senderRole: user.role, message, attachments,
    }], { session });
    return created;
  });
  return json({ success: true, ticket });
}, roles);

export const GET = protectedRoute(async (_req, _ctx, user) => {
  const tickets = await SupportTicket.find({ user: user._id })
    .sort({ updatedAt: -1 }).populate("assignedTo", "name").maxTimeMS(8000);
  return json({ success: true, tickets });
}, roles);

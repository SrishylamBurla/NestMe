import mongoose from "mongoose";
import Property from "@/models/Property";
import Notification from "@/models/Notification";
import User from "@/models/User";
import { protectedRoute, readJson, ApiError, json } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { reviewEvent, publishEvent } from "@/lib/notificationEvents";
import { sendEmail } from "@/lib/sendEmail";
import { escapeHtml } from "@/lib/emailSecurity";
import { sendPushNotification } from "@/lib/sendPushNotification";

async function contactOwner(note) {
  const owner = await User.findById(note.user).select("email fcmTokens");
  if (!owner) return;
  if (owner.fcmTokens?.length) {
    try {
      await sendPushNotification(owner.fcmTokens, {
        title: note.title, body: note.message,
        data: { type: note.type, screen: "PropertyDetails", propertyId: String(note.entityId) },
      });
    } catch (error) { console.error("Review push failed", error.name); }
  }
  if (owner.email) await sendEmail({
    to: owner.email, subject: note.title,
    html: '<p>'+escapeHtml(note.message)+'</p><a href="https://www.nestme.in'+note.link+'">View listing</a>',
  });
}

export function propertyReview(field) {
  return protectedRoute(async (req, { params }) => {
    const { id } = await params;
    const body = await readJson(req);
    const status = body[field];
    const reason = body.rejectionReason ?? "";
    const allowed = field === "status" ? ["approved","rejected"] : ["approved","rejected","pending"];
    if (!validObjectId(id) || !allowed.includes(status) || typeof reason !== "string" || reason.length > 2000)
      throw new ApiError("Invalid review details",400);

    const { property, note } = await mongoose.connection.transaction(async session => {
      const property = await Property.findById(id).session(session);
      if (!property) throw new ApiError("Property not found",404);
      const rejection = status === "rejected" ? reason.trim() : "";
      if (property.approvalStatus === status && (property.rejectionReason || "") === rejection)
        return { property };
      property.approvalStatus = status;
      property.listingVerifiedAt = null;
      property.markModified("listingVerifiedAt");
      property.$inc("qualityRevision", 1);
      property.rejectionReason = rejection;
      await property.save({session});
      const note = reviewEvent(property, new mongoose.Types.ObjectId());
      await Notification.create([note], {session});
      return { property, note };
    });
    if (note) {
      publishEvent(note);
      try { await contactOwner(note); }
      catch (error) { console.error("Review delivery failed", error.name); }
    }
    return json({ success:true, property });
  }, ["admin"]);
}

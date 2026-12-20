import { ApiError } from "./requestSecurity.js";

const categories = ["property", "lead", "payment", "verification", "technical", "account", "other"];
const priorities = ["low", "medium", "high"];

function clean(value, max, label) {
  if (typeof value !== "string" || value.trim().length > max) throw new ApiError(`Invalid ${label}`);
  return value.trim();
}

export function validateSupportAttachment(attachment, cloudName = process.env.CLOUDINARY_CLOUD_NAME) {
  const raw = attachment?.url;
  if (!cloudName || typeof raw !== "string" || raw.length > 2048) throw new ApiError("Invalid attachment");
  let url;
  try { url = new URL(raw); } catch { throw new ApiError("Invalid attachment"); }
  const parts = url.pathname.split("/").slice(1);
  const [cloud, resource, action, ...remaining] = parts;
  if (/^v\d+$/.test(remaining[0])) remaining.shift();
  if (url.origin !== "https://res.cloudinary.com" || url.username || url.password || url.search || url.hash ||
      cloud !== cloudName || !["image", "raw"].includes(resource) || action !== "upload" ||
      remaining.length !== 3 || remaining[0] !== "NestMe" || remaining[1] !== "support" ||
      !/^[\w.-]+$/.test(remaining[2]) || /^\.+$/.test(remaining[2])) {
    throw new ApiError("Invalid attachment URL");
  }
  return { url: url.href, type: resource === "raw" ? "pdf" : "image" };
}

export function validateSupportMessage(body, cloudName) {
  const message = clean(body.message ?? "", 4000, "message");
  const supplied = body.attachments ?? [];
  if (!Array.isArray(supplied) || supplied.length > 4) throw new ApiError("A maximum of four attachments is allowed");
  const attachments = supplied.map(item => validateSupportAttachment(item, cloudName));
  if (!message && !attachments.length) throw new ApiError("Message cannot be empty");
  return { message: message || "Attachment", attachments };
}

export function validateTicketInput(body, cloudName) {
  const subject = clean(body.subject, 160, "subject");
  if (!subject) throw new ApiError("Subject is required");
  const category = body.category ?? "other";
  const priority = body.priority ?? "medium";
  if (!categories.includes(category) || !priorities.includes(priority)) throw new ApiError("Invalid category or priority");
  return { subject, category, priority, ...validateSupportMessage(body, cloudName) };
}

import { ApiError } from "./requestSecurity.js";

export const leadStatuses = ["new", "contacted", "closed", "rejected"];
const terminal = status => ["closed", "rejected"].includes(status);
const actions = ["note", "schedule", "cancel", "complete", "status"];
export const historyLimit = 100;

export function visiblePlan(plan) {
  return {
    due: plan?.due ?? null,
    revision: plan?.revision ?? 0,
    history: Array.isArray(plan?.history) ? plan.history : [],
  };
}

// The mobile form sends a wall-clock IST time, not a timezone-less server time.
export function parseFollowTime(value, now = new Date()) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
    throw new ApiError("Enter a valid date and time in IST.");
  const due = new Date(value + ":00+05:30");
  if (!Number.isFinite(+due) || new Date(+due + 19800000).toISOString().slice(0, 16) !== value)
    throw new ApiError("Enter a valid date and time in IST.");
  if (+due <= +now || +due > +now + 366 * 86400000)
    throw new ApiError("Choose a future follow-up within one year.");
  return due;
}

export function followChange(lead, body, now = new Date()) {
  const plan = visiblePlan(lead.plan);
  if (!actions.includes(body.action)) throw new ApiError("Invalid follow-up action.");
  if (!Number.isSafeInteger(body.revision) || body.revision < 0 || !leadStatuses.includes(body.previousStatus))
    throw new ApiError("Refresh the lead before saving.");
  if (body.revision !== plan.revision || body.previousStatus !== lead.status)
    throw new ApiError("The lead has changed. Refresh and try again.", 409);
  let status = lead.status, due = plan.due;
  const event = { action: body.action, at: now };
  if (body.action === "note" || body.action === "schedule") {
    if (typeof (body.note ?? "") !== "string" || (body.note ?? "").length > 500)
      throw new ApiError("Notes may contain up to 500 characters.");
    const note = (body.note ?? "").trim();
    if (body.action === "note" && !note) throw new ApiError("Enter a note.");
    if (note) event.note = note;
  }
  if (body.action === "schedule") {
    if (terminal(status)) throw new ApiError("Reopen the lead before scheduling.");
    due = parseFollowTime(body.when, now);
    event.due = due;
  }
  if (body.action === "complete" || body.action === "cancel") {
    if (!due || terminal(status)) throw new ApiError("No active follow-up.", 409);
    event.due = due;
    due = null;
  }
  if (body.action === "status") {
    if (!leadStatuses.includes(body.status)) throw new ApiError("Invalid lead status.");
    if (body.status === status) return { status, plan, unchanged: true };
    status = body.status;
    event.status = status;
    if (terminal(status)) due = null;
  }
  // A note or non-terminal status edit must not generate a second reminder.
  // Scheduling binds a new recipient on the server; terminal actions clear it.
  const reminder = due && body.action !== "schedule" ? lead.plan?.reminder : undefined;
  return { status, plan: { due, revision: plan.revision + 1, history: [...plan.history, event].slice(-historyLimit), ...(reminder ? { reminder } : {}) } };
}

// Include absent legacy revision fields in the initial compare-and-set only.
export function followRevisionFilter(revision) {
  return revision === 0
    ? { $or: [{ "plan.revision": 0 }, { "plan.revision": { $exists: false } }] }
    : { "plan.revision": revision };
}

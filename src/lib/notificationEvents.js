// Only publish committed events. A disconnected socket must never undo a successful write.
export function publishEvent(note) {
  if (!note) return;
  try {
    global.io?.to(String(note.user)).emit("notification", {
      title: note.title, type: note.type, link: note.link, entityId: note.entityId,
    });
  } catch (error) {
    console.warn("Notification refresh deferred to polling", error.name);
  }
}

export function reviewEvent(property, revision) {
  const { approvalStatus: status, rejectionReason, title, _id, owner } = property;
  const [heading, message] = {
    approved: ["Property approved", "Your listing has been approved."],
    rejected: ["Property rejected", rejectionReason || "Please review your listing and make corrections."],
    pending: ["Property under review", "Your listing has been returned for review."],
  }[status];
  return {
    user: owner, entityId: _id, alertKey: "review:" + _id + ":" + revision,
    type: "property-" + status, priority: status === "rejected" ? "high" : "medium",
    title: heading, message: title + " — " + message,
    link: status === "approved" ? "/properties/" + _id : "/my-properties",
  };
}

export function visitEvent(visit, recipient, title) {
  const time = new Date(visit.startsAt).toLocaleString("en-IN", {timeZone:"Asia/Kolkata"});
  return {user:recipient, alertKey:"visit:"+visit._id+":"+visit.revision, title,
    message:time+" IST · "+visit.status, type:"system", link:"/site-visits", entityId:visit._id};
}

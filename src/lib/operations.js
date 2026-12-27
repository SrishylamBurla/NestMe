export const jobs = ["property-alerts", "subscription-reminders", "lead-follow-reminders"];
export function jobState(row, now = Date.now(), maxHours = 26) {
  if (!row) return "unseen";
  const age = now - Date.parse(row.startedAt);
  if (!Number.isFinite(age) || age < -60000) return "unknown";
  if (row.status === "running" && age > 120000) return "interrupted";
  if (age > maxHours * 3600000) return "overdue";
  return row.status;
}
export function jobResult(stats = {}) {
  const count = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const failed =
    count(stats.failed) +
    count(stats.delivery?.failed) +
    count(stats.visitReminders?.failed);
  const retry = count(stats.delivery?.retry);
  const more = !!(
    stats.more ||
    stats.delivery?.more ||
    stats.visitReminders?.more
  );
  return {
    status: failed ? "failed" : more || retry ? "attention" : "ok",
    failed,
    more,
    retry,
    processed: count(stats.processed),
    visits: count(stats.visitReminders?.processed),
    accepted: count(stats.delivery?.accepted),
    notified: count(stats.notified),
  };
}

// A single account already has a database lease. Stop starting new work
// when the shared function budget is low. Never retry a failed row in a loop.
export async function alertBatch(
  check,
  deadline,
  limit = 20,
  clock = Date.now,
) {
  let processed = 0;
  while (processed < limit && clock() < deadline) {
    const result = await check();
    if (!result.checked)
      return { checked: processed > 0, processed, more: false };
    processed++;
  }
  return { checked: processed > 0, processed, more: true };
}

export function maxAgeHours(value) {
  const hours = Number(value);
  return Number.isFinite(hours) && hours >= 0.05 && hours <= 168 ? hours : 26;
}

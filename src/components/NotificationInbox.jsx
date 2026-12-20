"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { notificationDestination } from "@/lib/notificationDestination";
import {
  useNotificationHistoryQuery, useMarkReadMutation, useMarkAllNotificationsMutation,
} from "@/store/services/notificationApi";

const action = "min-h-10 text-sm font-semibold text-teal-800 hover:underline disabled:opacity-50";
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

export default function NotificationInbox({ userId, compact = false, onNavigate }) {
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const router = useRouter();
  const { currentData: data, isError, refetch, isFetching } = useNotificationHistoryQuery(
    { userId, filter, page, limit: compact ? 8 : 20 },
    { pollingInterval: 30000, refetchOnMountOrArgChange: true, skip: !userId },
  );
  const [read, single] = useMarkReadMutation();
  const [readAll, bulk] = useMarkAllNotificationsMutation();
  const busy = single.isLoading || bulk.isLoading;
  function changePage(number) {
    setError("");
    setPage(number);
    if (!compact) window.scrollTo(0, 0);
  }
  async function update(note, href) {
    setError("");
    try {
      if (!note) await readAll().unwrap();
      else if (!note.isRead) await read(note._id).unwrap();
      if (href) {
        onNavigate?.();
        router.push(href);
      } else if (filter === "unread" && (!note || data.notifications.length === 1)) {
        changePage(note ? Math.max(1, page - 1) : 1);
      }
    } catch {
      setError("Could not update notifications. Please try again.");
    }
  }

  return <section aria-label="Notification history" className="text-slate-900">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
        {["all", "unread"].map(key => <button key={key} type="button" aria-pressed={filter === key}
          className={"min-h-10 rounded-lg px-3 text-sm font-semibold " + (filter === key ? "bg-[#10283b] text-white" : "text-slate-600")}
          onClick={() => { setFilter(key); changePage(1); }} disabled={busy}>
          {key === "all" ? "All" : "Unread" + (data ? " (" + data.unreadCount + ")" : "")}
        </button>)}
      </div>
      {data?.unreadCount > 0 && <button className={action} disabled={busy} onClick={() => update()}>
        {bulk.isLoading ? "Updating…" : "Mark all read"}
      </button>}
    </div>
    {error && <p role="alert" className="py-3 text-sm text-red-800">{error}</p>}
    {isError && <div role="alert" className="py-4 text-sm">Could not refresh notifications. <button className={action} onClick={refetch}>Try again</button></div>}
    {!data && !isError && <p role="status" className="py-8">Loading notifications…</p>}
    {data && <>
      {!data.notifications.length && <p role="status" className="py-12 text-center text-slate-600">
        {page > 1 ? "No more notifications on this page." : filter === "unread" ? "You’re all caught up." : "No notifications yet."}
      </p>}
      <ul className="divide-y divide-slate-200">
        {data.notifications.map(note => {
          const href = notificationDestination(note);
          const timestamp = new Date(note.createdAt);
          return <li key={note._id} className="py-2">
            <article className={"rounded-xl p-3 [overflow-wrap:anywhere] " + (note.isRead ? "bg-white" : "bg-teal-50")}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                {!note.isRead && <span className="font-semibold text-teal-800">● Unread</span>}
                {Number.isFinite(+timestamp) && <time dateTime={timestamp.toISOString()}>{date.format(timestamp)}</time>}
              </div>
              <h3 className="mt-1 font-semibold">{href ? <button className="text-left hover:underline" disabled={busy} onClick={() => update(note, href)}>{note.title} →</button> : note.title}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-700">{note.message}</p>
              {!note.isRead && <button className={action} disabled={busy} onClick={() => update(note)}>Mark as read</button>}
            </article>
          </li>;
        })}
      </ul>
    </>}
    {!compact && (page > 1 || data?.hasMore) && <nav aria-label="Notification pages" className="flex items-center justify-between border-t border-slate-200 py-3">
      <button disabled={page === 1 || busy || isFetching} className={action} onClick={() => changePage(page - 1)}>← Newer</button>
      <span className="text-sm">Page {page}</span>
      <button disabled={!data?.hasMore || busy || isFetching} className={action} onClick={() => changePage(page + 1)}>Older →</button>
    </nav>}
  </section>;
}

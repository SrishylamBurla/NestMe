

"use client";

import { useState, useMemo, useEffect } from "react";
import { useGetAgentLeadsQuery, useSaveAgentFollowMutation } from "@/store/services/agentApi";
import { useRouter } from "next/navigation";

export default function LeadsClient({ agentId }) {
  const { currentData: data, isLoading, isError, isFetching, refetch } =
    useGetAgentLeadsQuery(agentId, { skip: !agentId, pollingInterval: 30000, refetchOnMountOrArgChange: true });
  const router = useRouter();

  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [follow, setFollow] = useState("all");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const processedLeads = useMemo(() => {
    if (!data?.leads) return [];

    return [...data.leads]
      .filter((lead) =>
        filter === "all" ? true : lead.status === filter
      )
      .filter((lead) =>
        (lead.name || lead.user?.name || "")
          .toLowerCase()
          .includes(search.toLowerCase()) ||
        lead.property?.title
          ?.toLowerCase()
          .includes(search.toLowerCase())
      )
      .filter(lead => follow === "all" || followLabel(lead, now) === follow)
      .sort(
        (a, b) =>
          new Date(b.createdAt) - new Date(a.createdAt)
      );
  }, [data, filter, search, follow, now]);

  if (isError)
    return (
      <p className="p-4 text-red-500">
        Failed to load leads
      </p>
    );

  return (
    <section className="space-y-4">

      {/* Search */}
      <div>
        <input
          type="text"
          placeholder="Search by user or property..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-10 px-4 rounded-full bg-gray-50 focus:outline-none focus:ring-2 focus:ring-teal-400"
        />
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-3 flex-wrap">
        {["all", "new", "contacted", "closed", "rejected"].map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-2 py-1 rounded-full text-sm font-semibold transition ${
              filter === status
                ? "bg-gradient-to-r from-teal-500 to-teal-700 text-white shadow-md"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm font-medium" htmlFor="follow-filter">Follow-up</label>
        <select id="follow-filter" value={follow} onChange={e => setFollow(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option value="all">All dates</option>
          <option value="scheduled">Scheduled</option>
          <option value="overdue">Overdue</option>
        </select>
        <button type="button" disabled={isFetching} onClick={refetch} className="rounded-xl border border-teal-200 px-3 py-2 text-sm text-teal-800">Refresh</button>
      </div>

      {/* Skeleton */}
      {isLoading && (
        <div className="space-y-4">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="animate-pulse bg-white rounded-3xl h-40 shadow-md"
            />
          ))}
        </div>
      )}

      {/* Empty */}
      {!isLoading && processedLeads.length === 0 && (
        <div className="bg-white/70 backdrop-blur-xl border border-white/40 rounded-3xl p-8 text-center shadow-md text-slate-500">
          No leads found.
        </div>
      )}

      {/* Leads List */}
      <div className="space-y-6">

        {processedLeads.map((lead) => (
          <div
            key={lead._id}
            className="bg-white/80 backdrop-blur-xl border border-white/40 rounded-3xl p-6 shadow-md hover:shadow-2xl transition-all duration-300"
          >
            {/* Top */}
            <div className="flex flex-wrap gap-2 justify-between items-start border-b border-slate-100 pb-4">
              <div>
                <p className="font-bold text-lg text-slate-800">
                  {lead.name || lead.user?.name || "Client"}
                </p>
                <p className="break-all text-sm text-slate-500">
                  {lead.email || lead.user?.email}
                </p>
                <p className="text-sm text-slate-500">
                  {lead.phone || lead.user?.phone || "No phone provided"}
                </p>
              </div>

              <span className="text-xs text-slate-400">
                {new Date(lead.createdAt).toLocaleDateString()}
              </span>
            </div>

            {/* Message */}
            {lead.message && (
              <div className="mt-4 bg-gradient-to-r from-teal-50 to-teal-50 p-3 rounded-xl border border-teal-100">
                <p className="text-sm text-slate-700 italic">
                  “{lead.message}”
                </p>
              </div>
            )}

            {/* Property */}
            {lead.property && (
              <button type="button" onClick={() => router.push(`/properties/${lead.property._id}`)} className="w-full text-left mt-4 p-4 bg-gradient-to-br from-white to-teal-50 border border-teal-100 rounded-2xl shadow-sm">
                <p className="font-semibold text-slate-800">
                  {lead.property.title}
                </p>
                <p className="text-sm text-slate-500">
                  ₹ {lead.property.priceLabel} • {lead.property.city}
                </p>
              </button>
            )}

            <FollowControls agentId={agentId} lead={lead} refresh={refetch} now={now} />

          </div>
        ))}

      </div>

    </section>
  );
}

function followLabel(lead, now) {
  if (!lead.plan?.due || ["closed", "rejected"].includes(lead.status)) return "none";
  return Date.parse(lead.plan.due) <= now ? "overdue" : "scheduled";
}
function ist(value) {
  return new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: false });
}
function FollowControls({ agentId, lead, refresh, now }) {
  const [save, { isLoading }] = useSaveAgentFollowMutation();
  const [when, setWhen] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const terminal = ["closed", "rejected"].includes(lead.status);
  const hasDue = followLabel(lead, now) !== "none";
  async function commit(action, status) {
    if (isLoading) return;
    setError("");
    try {
      await save({ agentId, leadId: lead._id, previousStatus: lead.status,
        revision: lead.plan?.revision ?? 0, action, status, when,
        note: ["schedule", "note"].includes(action) ? note : "" }).unwrap();
      if (["schedule", "note"].includes(action)) setNote("");
      if (action === "schedule") setWhen("");
    } catch (e) {
      setError(e?.data?.message || "Could not save the lead. Please refresh.");
      if (e?.status === 409) refresh();
    }
  }
  const button = "rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50";
  return (
    <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold capitalize text-teal-800">{lead.status}</span>
        {["new", "contacted", "closed", "rejected"].map(status => (
          <button key={status} type="button" disabled={isLoading || status === lead.status} className={button}
            onClick={() => commit("status", status)}>{status}</button>
        ))}
      </div>
      {hasDue && <p className="text-sm font-medium text-teal-800">{followLabel(lead, now) === "overdue" ? "Overdue" : "Scheduled"} · {ist(lead.plan.due)} IST</p>}
      <button type="button" aria-expanded={open} className={button} onClick={() => setOpen(!open)}>{open ? "Hide follow-up" : "Manage follow-up"}</button>
      {open && (
        <div className="space-y-3 rounded-2xl border border-teal-100 bg-teal-50/40 p-3">
          {!terminal && <label className="block text-sm font-medium">
            Follow-up date and time (IST)
            <input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} className="mt-1 block w-full min-w-0 rounded-xl border border-slate-200 bg-white p-2" />
          </label>}
          <label className="block text-sm font-medium">
            Private note
            <textarea value={note} maxLength={500} onChange={e => setNote(e.target.value)} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white p-2" rows={3} />
          </label>
          <div className="flex flex-wrap gap-2">
            {!terminal && <button type="button" disabled={!when || isLoading} className="rounded-xl bg-teal-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={() => commit("schedule")}>{hasDue ? "Reschedule" : "Schedule follow-up"}</button>}
            <button type="button" disabled={!note.trim() || isLoading} className={button} onClick={() => commit("note")}>Save note</button>
            {hasDue && <>
              <button type="button" disabled={isLoading} className={button} onClick={() => commit("complete")}>Mark done</button>
              <button type="button" disabled={isLoading} className={button} onClick={() => commit("cancel")}>Cancel follow-up</button>
            </>}
          </div>
          <h3 className="text-sm font-semibold text-slate-700">Activity · latest 100</h3>
          {!(lead.plan?.history?.length) && <p className="text-sm text-slate-500">No activity yet.</p>}
          {[...(lead.plan?.history || [])].reverse().map((event, i) => (
            <div key={i} className="break-words border-t border-teal-100 pt-2 text-sm">
              <p className="font-medium capitalize">{event.action} {event.status || ""} · {ist(event.at)} IST</p>
              {event.due && <p>Follow-up: {ist(event.due)} IST</p>}
              {event.note && <p className="whitespace-pre-wrap">{event.note}</p>}
            </div>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

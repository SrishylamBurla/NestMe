"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";

const date = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      }) + " IST"
    : "—";
const labels = {
  ok: "Completed",
  unseen: "No recorded run",
  failed: "Failures",
  attention: "Work remaining",
  running: "Running",
  interrupted: "Check for timeout",
  overdue: "Overdue",
  unknown: "Check timestamps",
};
export default function Operations() {
  const { user, isLoading } = useAuth();
  if (!user && isLoading) return <p className="p-6">Checking access…</p>;
  if (user?.role !== "admin")
    return <p className="p-6">Administrator access required.</p>;
  return <Dashboard key={user._id} />;
}
function Dashboard() {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/operations", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ data, revision });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ revision, error: true });
      });
    return () => controller.abort();
  }, [revision]);
  const loading = result?.revision !== revision;
  const data = result?.data;
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 text-slate-900 sm:p-7">
      <header className="rounded-2xl bg-gradient-to-br from-slate-900 to-teal-900 p-6 text-white">
        <Link className="text-sm text-teal-100" href="/admin/dashboard">
          ← Dashboard
        </Link>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Operations</h1>
          <button
            disabled={loading}
            onClick={() => setRevision((v) => v + 1)}
            className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-teal-900"
          >
            {loading ? "Checking…" : "Refresh"}
          </button>
        </div>
        <p className="mt-2 text-sm text-slate-200">
          Scheduled work and delivery queues · {date(data?.asOf)}
        </p>
      </header>
      {result?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">
          Could not read the operations snapshot. Check your session and
          database, then refresh.
        </p>
      )}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              [data.dueAlerts, "Alert profiles due"],
              [data.lateDeliveries, "Renewals overdue by 1h"],
              [data.failedDeliveries, "Delivery failures · 24h"],
              [data.openReports, "Open listing reports"],
            ].map(([value, label]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <p className="text-2xl font-bold text-teal-900">{value}</p>
                <p className="mt-1 text-sm text-slate-600">{label}</p>
              </div>
            ))}
          </div>
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Latest scheduled runs</h2>
            {data.jobs.map((j) => (
              <article
                key={j.name}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">
                    {j.name === "property-alerts"
                      ? "Property alerts and visits"
                      : j.name === "lead-follow-reminders" ? "Lead follow-up reminders" : "Subscription reminders"}
                  </h3>
                  <span
                    className={
                      "rounded-full px-3 py-1 text-sm font-semibold " +
                      (j.state === "ok"
                        ? "bg-teal-50 text-teal-800"
                        : "bg-amber-50 text-amber-900")
                    }
                  >
                    {labels[j.state]}
                  </span>
                </div>
                {j.startedAt ? (
                  <>
                    <p className="mt-3 text-sm text-slate-600">
                      Started {date(j.startedAt)} · Finished{" "}
                      {date(j.finishedAt)}
                    </p>
                    {j.finishedAt && (
                      <p className="mt-2 text-sm">
                        Processed {j.processed ?? 0} ·{" "}
                        {j.name === "property-alerts"
                          ? "Visits " + (j.visits ?? 0)
                          : "In-app " +
                            (j.notified ?? 0) +
                            " · Provider accepted " +
                            (j.accepted ?? 0) +
                            " · Retries " +
                            (j.retry ?? 0)}{" "}
                        · Failed {j.failed ?? 0}
                        {j.more ? " · Check remaining work" : ""}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">
                    Check the schedule and authorization if the first run was
                    expected.
                  </p>
                )}
              </article>
            ))}
          </section>
          <p className="text-sm leading-6 text-slate-600">
            Runs older than {data.hours} hours are overdue. Renewal email is{" "}
            {data.renewalEmail ? "enabled" : "off"} and push is{" "}
            {data.renewalPush ? "enabled" : "off"}. Provider acceptance does not
            confirm receipt. Refresh to read current counts.
          </p>
          <Link
            className="inline-block text-sm font-semibold text-teal-800 underline"
            href="/admin/property-quality"
          >
            Review listing reports →
          </Link>
        </>
      )}
    </main>
  );
}

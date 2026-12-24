"use client";
import { useState } from "react";
import Link from "next/link";
import { useDispatch } from "@/store/context";
import { api } from "@/store/api";
import {
  assessListing,
  isDue,
  isPublicListing,
  REPORT_REASONS,
} from "@/lib/listingQuality";

const button =
  "rounded-lg bg-teal-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
async function send(id, body) {
  const response = await fetch("/api/properties/" + id + "/quality", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.message || "Could not save. Please try again.");
  return data;
}

export function OwnerQuality({ property: p }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const dispatch = useDispatch();
  const { score, issues } = assessListing(p);
  async function confirm() {
    setBusy(true);
    try {
      await send(p._id, { action: "confirm" });
      setConfirmed(true);
      setMessage("Availability confirmed today.");
      dispatch(api.util.invalidateTags(["Property"]));
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm text-slate-800">
      <details>
        <summary className="cursor-pointer font-semibold text-teal-900">
          Listing quality · {score}/100
        </summary>
        {issues.length ? (
          <ul className="mt-2 list-disc pl-5">
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        ) : (
          <p>All completeness checks passed.</p>
        )}
      </details>
      {!confirmed && isDue(p) && (
        <div className="mt-2">
          <p className="mb-2">
            Is this property still available? If it has sold or rented, update
            its status instead.
          </p>
          <button
            type="button"
            disabled={busy}
            className={button}
            onClick={confirm}
          >
            {busy ? "Saving…" : "Confirm availability"}
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="mt-2">
          {message}
        </p>
      )}
    </div>
  );
}

export function ListingTrust({ property: p, user, owner }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  if (!isPublicListing(p)) return null;
  async function report(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await send(p._id, {
        action: "report",
        reason: data.get("reason"),
        detail: data.get("detail"),
      });
      setSent(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm text-slate-600">
      {p.listingVerifiedAt && (
        <p>
          <strong className="text-teal-800">✓ Listing verified</strong> · NestMe
          reviewed the listing details on{" "}
          {new Date(p.listingVerifiedAt).toLocaleDateString("en-IN")}. Check
          ownership documents independently.
        </p>
      )}
      {isDue(p) ? (
        <p className="text-amber-800">
          Availability needs reconfirmation. Check with the owner before
          visiting.
        </p>
      ) : (
        p.availabilityConfirmedAt && (
          <p>
            Owner confirmed availability on{" "}
            {new Date(p.availabilityConfirmedAt).toLocaleDateString("en-IN")}.
          </p>
        )
      )}
      {owner ? (
        <OwnerQuality property={p} />
      ) : sent ? (
        <p role="status">Thank you. Your report is awaiting review.</p>
      ) : (
        <details>
          <summary className="cursor-pointer font-semibold text-slate-700">
            Report this listing
          </summary>
          {!user ? (
            <Link href="/login" className="text-teal-800 underline">
              Sign in to report this property
            </Link>
          ) : (
            <form onSubmit={report} className="mt-3 grid gap-3">
              <label>
                Reason
                <select
                  required
                  name="reason"
                  defaultValue=""
                  className="mt-1 w-full rounded-lg border bg-white p-2"
                >
                  <option disabled value="">
                    Choose a reason
                  </option>
                  {REPORT_REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label>
                Details (optional)
                <textarea
                  name="detail"
                  maxLength={500}
                  className="mt-1 w-full rounded-lg border p-2"
                  placeholder="Leave out personal or financial details."
                />
              </label>
              {error && (
                <p role="alert" className="text-red-800">
                  {error}
                </p>
              )}
              <button className={button} disabled={busy}>
                {busy ? "Sending…" : "Submit report"}
              </button>
            </form>
          )}
        </details>
      )}
    </div>
  );
}

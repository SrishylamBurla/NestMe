"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { isValidLocation } from "@/lib/propertyValidation";
import { useAuth } from "@/hooks/useAuth";
import { useDispatch } from "@/store/context";
import { api } from "@/store/api";

const endpoint = "/api/admin/property-quality";
const btn =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:border-teal-600 disabled:opacity-50";
const primary =
  "rounded-lg bg-teal-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
async function request(url, options = {}) {
  const response = await fetch(url, { cache: "no-store", ...options });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.message || "Unable to load reviews. Try again.");
  return data;
}

export default function PropertyQuality() {
  const { user, isLoading } = useAuth();
  if (isLoading && !user) return <p className="p-6">Checking access…</p>;
  if (user?.role !== "admin")
    return <p className="p-6">Administrator access required.</p>;
  return <Queue key={user._id} />;
}

function Queue() {
  const [view, setView] = useState("listings");
  const [history, setHistory] = useState([""]);
  const [page, setPage] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [working, setWorking] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [filter, setFilter] = useState("all");
  const dispatch = useDispatch();
  const reports = view === "reports";
  const before = history.at(-1);
  useEffect(() => {
    const controller = new AbortController();
    request(endpoint + "?" + new URLSearchParams({ view, before }), {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setPage(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [view, before, refresh]);

  function reload(stack = history) {
    setPage(null);
    setError("");
    setHistory(stack);
    setRefresh((v) => v + 1);
  }
  async function act(id, action, revision) {
    if (
      action === "verify" &&
      !window.confirm(
        "Have you checked the photos, price, address and map pin? This will show a public verification badge.",
      )
    )
      return;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      await request(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, revision }),
      });
      dispatch(api.util.invalidateTags(["Property"]));
      setNotice(
        {
          verify: "Listing verified.",
          revoke: "Badge removed.",
          resolved: "Report resolved.",
          dismissed: "Report dismissed.",
        }[action],
      );
      reload(reports && page.items.length === 1 ? [""] : history);
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(false);
    }
  }
  const items = (page?.items || []).filter(
    ({ property: p, similar }) =>
      reports ||
      filter === "all" ||
      (filter === "duplicates"
        ? similar.length
        : filter === "stale"
          ? p.due
          : filter==="issues"?p.issues.length:p.flags?.some(f=>f.kind===filter)),
  );
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 text-slate-800 sm:p-7">
      <header className="rounded-2xl bg-gradient-to-br from-slate-900 to-teal-900 p-5 text-white sm:p-7">
        <Link href="/admin/properties" className="text-sm text-teal-100">
          ← All properties
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">
          Listing quality
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-teal-50">
          Review listing details before awarding a badge. Scores measure
          completeness. Confirm each address and map pin manually.
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        {["listings", "reports"].map((v) => (
          <button
            key={v}
            disabled={working}
            aria-pressed={view === v}
            className={view === v ? primary : btn}
            onClick={() => {
              setView(v);
              setNotice("");
              setFilter("all");
              reload([""]);
            }}
          >
            {v === "reports"
              ? "Open reports" + (page ? " (" + page.open + ")" : "")
              : "Listings"}
          </button>
        ))}
        <button className={btn} disabled={working} onClick={() => reload()}>
          Refresh
        </button>
        {!reports && (
          <select
            className={btn}
            aria-label="Filter this page"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All on this page</option>
            <option value="issues">Needs improvement</option>
            <option value="price">Price discrepancies</option>
            <option value="pin">Check map pins</option>
            <option value="purpose">Title and purpose</option>
            <option value="photo">Photo links</option>
            <option value="details">Room counts</option>
            <option value="duplicates">Possible duplicates</option>
            <option value="stale">Confirmation due</option>
          </select>
        )}
      </div>
      <p className="text-sm text-slate-600">
        {reports
          ? "Review the listing and take any necessary action in Properties before closing the report. Closing a report leaves the listing unchanged."
          : "Filters apply to this page. Matches across the catalogue share an address, type, area and bedroom count. Distinct units can match."}
      </p>
      {notice && (
        <p role="status" className="text-teal-800">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      {!page && !error && <p>Loading…</p>}
      {page && !items.length && (
        <p>
          {reports
            ? "No open reports on this page."
            : "No listings match on this page."}
        </p>
      )}
      {items.map(({ _id, property: p, reason, detail, similar, createdAt }) => (
        <article
          key={_id}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-sm"
        >
          {reports && (
            <div className="rounded-xl bg-amber-50 p-3 text-amber-950">
              <strong>{reason}</strong> ·{" "}
              {new Date(createdAt).toLocaleDateString("en-IN")}
              <p className="break-words">{detail}</p>
            </div>
          )}
          {p ? (
            <>
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <h2 className="break-words text-lg font-bold">{p.title}</h2>
                  <p>
                    {[p.address, p.city, p.state].filter(Boolean).join(", ")}
                  </p>
                </div>
                <strong className="text-lg text-teal-800">{p.score}/100</strong>
              </div>
              <p className="capitalize">
                {p.propertyType} · {p.listingType} · {p.approvalStatus} ·{" "}
                {p.listingStatus}
                {p.listingVerifiedAt ? " · Verified" : ""}
              </p>
              <p className="break-words text-slate-600">
                Price label {p.priceLabel || "—"} · ₹{p.priceValue ?? "—"} · Pin{" "}
                {p.location?.lat ?? "—"}, {p.location?.lng ?? "—"}
              </p>
              {p.preview?.length>0&&<PhotoReview key={JSON.stringify([p._id,p.preview])} urls={p.preview}/>}
              {p.due && (
                <p className="text-amber-800">Availability confirmation due</p>
              )}
              {!!p.issues.length && (
                <p className="text-amber-900">{p.issues.join(" · ")}</p>
              )}
              {!!similar?.length && (
                <div className="rounded-lg bg-amber-50 p-3">
                  Possible duplicates
                  {similar.map((m) => (
                    <Link
                      className="block break-words underline"
                      key={m._id}
                      href={"/admin/properties/" + m._id}
                    >
                      {m.title} · {m._id.slice(-6)}
                    </Link>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Link className={btn} href={"/admin/properties/" + p._id}>
                  Inspect
                </Link>
                {isValidLocation(p.location) && (
                  <a
                    className={btn}
                    href={
                      "https://www.openstreetmap.org/?mlat=" +
                      Number(p.location.lat) +
                      "&mlon=" +
                      Number(p.location.lng) +
                      "#map=18/" +
                      Number(p.location.lat) +
                      "/" +
                      Number(p.location.lng)
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    Check pin ↗
                  </a>
                )}
                <Link className={btn} href={"/admin/properties/edit/" + p._id}>
                  Edit
                </Link>
                {(p.listingVerifiedAt || p.canVerify) && (
                  <button
                    disabled={working}
                    className={primary}
                    onClick={() =>
                      act(
                        p._id,
                        p.listingVerifiedAt ? "revoke" : "verify",
                        p.qualityRevision,
                      )
                    }
                  >
                    {p.listingVerifiedAt ? "Remove badge" : "Verify listing"}
                  </button>
                )}
              </div>
            </>
          ) : (
            <p>Listing removed</p>
          )}
          {reports && (
            <div className="flex gap-2 border-t pt-3">
              <button
                className={primary}
                disabled={working}
                onClick={() => act(_id, "resolved")}
              >
                Mark resolved
              </button>
              <button
                className={btn}
                disabled={working}
                onClick={() => act(_id, "dismissed")}
              >
                Dismiss report
              </button>
            </div>
          )}
        </article>
      ))}
      <footer className="flex items-center gap-3">
        <button
          className={btn}
          disabled={working || history.length === 1}
          onClick={() => reload(history.slice(0, -1))}
        >
          Previous
        </button>
        Page {history.length}
        <button
          className={btn}
          disabled={working || !page?.next}
          onClick={() => reload([...history, page.next])}
        >
          Next
        </button>
      </footer>
    </main>
  );
}

function PhotoReview({urls}){
 const [results,setResults]=useState({});
 const [attempt,setAttempt]=useState(0);
 function start(){
  setAttempt(n=>n+1);
  setResults({});
 }
 const failed=Object.values(results).includes(false);
 return <div className="space-y-2">
 <button type="button" className={btn} onClick={start}>{attempt?'Retry photos':'Check photos'} ({urls.length})</button>
 {attempt>0&&<div className="flex flex-wrap gap-2" key={attempt}>{urls.map((url,i)=><div key={i} className="w-24 text-xs">
 <Image unoptimized referrerPolicy="no-referrer" loading="eager" src={url} alt={'Photo '+(i+1)} className="h-16 rounded-lg object-cover" width={96} height={64} onLoad={()=>setResults(r=>({...r,[i]:true}))} onError={()=>setResults(r=>({...r,[i]:false}))}/>
 {results[i]===undefined?'Checking…':results[i]?'Loaded':'Failed to load'}
 </div>)}</div>}
 {failed&&<p className="text-amber-900">Retry on a stable connection before replacing a photo.</p>}
 </div>
}

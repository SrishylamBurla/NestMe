"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {useAuth} from "@/hooks/useAuth";
import {criteriaURL} from "@/lib/savedSearchCriteria";

const button="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50";
const format=n=>"₹"+Number(n).toLocaleString("en-IN");
async function api(path,method="GET",body,signal){
  const r=await fetch("/api"+path,{method,cache:"no-store",signal,...(body!==undefined?{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
  const data=await r.json();
  if(!r.ok)throw new Error(data.message||"Request failed");
  return data;
}
function SearchRow({search,onUpdate,onDelete,busy}){
  const [name,setName]=useState(search.name);
  const [editing,setEditing]=useState(false);
  const c=search.criteria;
  let locations=[];
  try{locations=JSON.parse(c.localities||"[]").map(p=>p.address||p.city);}catch{}
  const description=[...locations,c.q,c.city,c.listingType,c.propertyType,c.beds?`${c.beds} BHK`:"",c.minPrice?`From ${format(c.minPrice)}`:"",c.maxPrice?`Up to ${format(c.maxPrice)}`:"",c.polygon?"Custom boundary":c.north?"Map area":"All matching locations"].filter(Boolean).join(" · ");
  return <article className="border border-slate-200 bg-white rounded-xl p-4 space-y-3 min-w-0">
    {editing?<form className="flex flex-wrap gap-2" onSubmit={async e=>{e.preventDefault();if(await onUpdate(search._id,{name}))setEditing(false);}}>
      <input className="border rounded-lg p-2 min-w-0 flex-1 text-sm" required maxLength={80} value={name} onChange={e=>setName(e.target.value)} aria-label="Search name"/>
      <button className={button} disabled={busy}>Save</button><button type="button" className={button} onClick={()=>{setName(search.name);setEditing(false);}}>Cancel</button>
    </form>:<h2 className="font-bold text-lg break-words">{search.name}</h2>}
    <p className="text-sm text-slate-600 break-words">{description}</p>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={search.alertsEnabled} disabled={busy} onChange={e=>onUpdate(search._id,{alertsEnabled:e.target.checked})}/>New match and price-drop alerts</label>
    {search.alertsEnabled&&search.trackingStatus==="too-broad"&&<p className="text-xs text-amber-800">Alerts paused: more than 250 matches. Save a narrower search to track it.</p>}
    {search.lastCheckedAt&&<p className="text-xs text-slate-500">Last checked: {new Date(search.lastCheckedAt).toLocaleString("en-IN")}</p>}
    <div className="flex flex-wrap gap-2"><Link className="rounded-lg bg-teal-700 text-white px-3 py-2 text-sm font-semibold" href={criteriaURL(c)}>View results</Link>
      <button className={button} disabled={busy} onClick={()=>setEditing(true)}>Rename</button>
      <button className={button+" text-red-700"} disabled={busy} onClick={()=>{if(window.confirm("Delete this saved search?"))onDelete(search._id);}}>Delete</button></div>
  </article>;
}
export default function SavedSearchesPage() {
  const { user, isLoading: authLoading, isError: authError, refetch } = useAuth();
  const userId = user?._id;
  return <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900">
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><Link href="/" className="text-sm text-teal-700">← NestMe home</Link><h1 className="text-2xl font-bold">Saved searches & alerts</h1><p className="text-sm text-slate-500">Keep track of the properties that matter to you.</p></div><div className="flex flex-wrap gap-2"><Link href="/saved" className={button}>Favourites</Link><Link href="/explore" className="rounded-lg bg-teal-700 px-4 py-2 text-white text-sm font-semibold">Explore properties</Link></div></header>
      {authLoading && <p role="status">Loading account…</p>}
      {!authLoading && authError && <p role="alert" className="rounded-xl bg-white p-5">
        Unable to check your account. <button className={button} onClick={() => refetch()}>Try again</button>
      </p>}
      {!authLoading && !authError && !userId && <div className="rounded-xl border bg-white p-5">Please <Link href="/login" className="text-teal-700 underline">sign in</Link> to manage your searches.</div>}
      {userId && <SavedSearchContent key={String(userId)} hidden={authLoading}/>}
    </div>
  </main>;
}

// Keying the content by account prevents another account's saved search
// data, alerts, notices or in-flight requests from being reused.
function SavedSearchContent({ hidden }) {
  const [version, setVersion] = useState(0);
  const [response, setResponse] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const loading = response?.version !== version;
  const snapshot = loading ? null : response.data;
  const searches = snapshot?.searches || [];
  const prefs = snapshot?.prefs || null;
  const recommendations = snapshot?.recommendations || [];
  const error = actionError || (loading ? "" : response.error);

  useEffect(() => {
    const controller = new AbortController();
    const options = ["GET", undefined, controller.signal];
    Promise.all([
      api("/saved-searches", ...options),
      api("/property-alerts", ...options),
      api("/properties/recommended", ...options),
    ]).then(([s, p, r]) => {
      if (!controller.signal.aborted) {
        setResponse({
          version,
          data: {
            searches: Array.isArray(s.searches) ? s.searches : [],
            prefs: p,
            recommendations: Array.isArray(r.properties) ? r.properties : [],
          },
          error: "",
        });
      }
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setResponse({
          version, data: null, error: error.message || "Unable to load searches",
        });
      }
    });
    return () => controller.abort();
  }, [version]);

  function load() {
    setActionError("");
    setVersion((n) => n + 1);
  }

  async function action(fn) {
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      const result = await fn();
      load();
      if (result?.message) setNotice(result.message);
      return true;
    } catch (error) {
      setActionError(error.message || "Request failed");
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (hidden) return null;
  return <>
        {error&&<div role="alert" className="rounded-xl bg-red-50 text-red-700 p-3 text-sm">{error} <button className="underline" onClick={load}>Retry</button></div>}
        {notice&&<p role="status" className="text-sm text-teal-700">{notice}</p>}
        {loading?<p role="status">Loading searches…</p>:!snapshot?null:<>
          <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap justify-between items-center gap-4">
            <div><h2 className="font-bold">Favourite property alerts</h2><p className="text-sm text-slate-500">Receive in-app alerts when an observed favourite becomes cheaper.</p>{prefs?.favoriteStatus==="too-broad"&&<p className="text-xs text-amber-800">Alerts paused: more than 250 favourites.</p>}<label className="flex items-center gap-2 text-sm mt-2"><input type="checkbox" checked={!!prefs?.favoriteAlerts} disabled={busy||!prefs} onChange={e=>action(()=>api("/property-alerts","PATCH",{favoriteAlerts:e.target.checked}))}/>Enable price-drop alerts</label></div>
            <div><button className={button} disabled={busy} onClick={()=>action(async()=>{const result=await api("/property-alerts/check","POST");return {...result,message:result.checked?"Alert check completed. See your notifications.":result.message};})}>{busy?"Working…":"Check for alerts now"}</button>{prefs?.lastCheckedAt&&<p className="text-xs text-slate-500 mt-1">Last check: {new Date(prefs.lastCheckedAt).toLocaleString("en-IN")}</p>}</div>
          </section>
          <section><h2 className="font-bold text-lg mb-3">Your searches ({searches.length}/10)</h2>{!searches.length?<p className="bg-white rounded-xl border p-5 text-sm text-slate-600">No saved searches yet. Apply filters in Explore, then select Save search.</p>:<div className="grid gap-3 md:grid-cols-2">{searches.map(s=><SearchRow key={s._id} search={s} busy={busy} onUpdate={(id,body)=>action(()=>api("/saved-searches/"+id,"PATCH",body))} onDelete={id=>action(()=>api("/saved-searches/"+id,"DELETE"))}/>)}</div>}</section>
          <section><h2 className="font-bold text-lg">Recommended for you</h2><p className="text-sm text-slate-500 mb-3">Current listings that match your saved criteria.</p>{!recommendations.length?<p className="text-sm text-slate-500">No matching recommendations yet.</p>:<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{recommendations.map(p=><Link key={p._id} href={"/properties/"+p._id} className="min-w-0 flex gap-3 bg-white border rounded-xl p-3 hover:border-teal-500">{p.images?.[0]?.url?<Image src={p.images[0].url} alt="" width={192} height={192} unoptimized loading="lazy" className="h-24 w-24 rounded-lg object-cover shrink-0"/>:<div className="h-24 w-24 bg-slate-100 rounded-lg shrink-0"/>}<div className="min-w-0"><p className="font-bold">{format(p.priceValue)}</p><p className="font-semibold break-words">{p.title}</p><p className="text-xs text-slate-500 break-words">{p.address}, {p.city}</p><p className="text-xs text-teal-700 mt-1 break-words">Matches {p.matchedSearch}</p></div></Link>)}</div>}</section>
        </>}
  </>;
}

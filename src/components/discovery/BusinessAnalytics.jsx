"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
const num=n=>Number(n||0).toLocaleString("en-IN");
export default function BusinessAnalytics(){
 const [response, setResponse] = useState(null);
 const [attempt, retry] = useState(0);
 const current = response?.attempt === attempt ? response : null;
 const data = current?.data || null;
 const error = current?.error || "";
 useEffect(() => {
   const controller = new AbortController();
   fetch("/api/business-analytics", {
     credentials: "include", cache: "no-store", signal: controller.signal,
   }).then(async (res) => {
     const data = await res.json();
     if (!res.ok) throw new Error(data.message || "Unable to load analytics");
     if (!controller.signal.aborted) setResponse({ attempt, data, error: "" });
   }).catch((error) => {
     if (!controller.signal.aborted) setResponse({
       attempt, data: null, error: error.message || "Unable to load analytics",
     });
   });
   return () => controller.abort();
 }, [attempt]);
 if(error)return <div className="rounded-2xl border border-slate-200 bg-white p-5" role="alert"><p>{error}</p><button className="mt-3 text-teal-700 font-semibold" onClick={()=>retry(n=>n+1)}>Retry</button></div>;
 if(!data)return <div role="status" className="rounded-2xl bg-white p-6 border animate-pulse">Loading business analytics…</div>;
 const max=Math.max(1,...data.months.flatMap(m=>[m.leads,m.visits]));
 const metrics=[["Listings",data.totals.properties],["Recorded views",data.totals.views],["Leads",data.totals.leads],["Visit requests",data.totals.visits],["Closed lead rate",`${data.closedLeadRate}%`],...(data.role==="admin"?[["Users",data.users],["Agents",data.agents]]:[])];
 return <section className="space-y-5 min-w-0">
 <div className="rounded-2xl bg-slate-900 text-white p-5 sm:p-7"><p className="text-nestme-gold uppercase text-xs tracking-widest font-semibold">NestMe · Business intelligence</p><h1 className="text-2xl sm:text-3xl font-bold mt-2">Portfolio performance</h1><p className="mt-1 text-slate-300 text-sm">Live listing, enquiry and visit activity.</p><Link href="/site-visits" className="inline-block mt-4 text-teal-200 font-semibold text-sm">Manage my property visits →</Link></div>
 <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{metrics.map(([name,value])=><div key={name} className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">{name}</p><p className="mt-2 text-2xl font-bold text-slate-900">{typeof value==="number"?num(value):value}</p></div>)}</div>
 <div className="grid lg:grid-cols-2 gap-4"><div className="rounded-2xl border border-slate-200 bg-white p-5 min-w-0"><h2 className="font-bold">Activity · last six months</h2><p className="text-xs text-slate-500 mt-1">Requests created in each month (IST).</p><div className="flex gap-4 mt-4 text-xs"><span className="text-teal-700">■ Leads</span><span className="text-slate-700">■ Visits</span></div><div className="flex items-end gap-2 mt-4 h-44">{data.months.map(m=><div key={m.month} className="flex-1 min-w-0 flex flex-col justify-end items-center h-full"><div className="flex items-end gap-1 w-full justify-center h-full"><div title={`${m.leads} leads`} className="bg-teal-600 w-2/5 rounded-t" style={{height:`${m.leads/max*100}%`}}/><div title={`${m.visits} visits`} className="bg-slate-800 w-2/5 rounded-t" style={{height:`${m.visits/max*100}%`}}/></div><span className="mt-2 text-[10px] text-slate-500">{m.month.slice(2)}</span><span className="text-[10px]">{m.leads}/{m.visits}</span></div>)}</div></div>
 <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-bold">Workflow status</h2>{[["Listings",data.properties],["Leads",data.leads],["Visits",data.visits]].map(([title,values])=><div key={title} className="mt-4"><h3 className="text-sm text-slate-500 font-medium">{title}</h3><div className="flex flex-wrap gap-2 mt-2">{Object.entries(values).length?Object.entries(values).map(([k,v])=><span key={k} className="rounded-lg bg-slate-100 px-2 py-1 text-xs capitalize">{k} · <b>{num(v)}</b></span>):<span className="text-xs text-slate-500">No records</span>}</div></div>)}<p className="text-xs text-slate-500 mt-4">Closed leads are workflow outcomes, not verified completed sales.</p></div></div>
 <div className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-bold">Most viewed listings</h2><div className="mt-3 overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-slate-500"><tr>{["Property","Price","Views","Recorded leads"].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{data.top.map(p=><tr key={p._id} className="border-t border-slate-100"><td className="p-2"><Link className="font-semibold text-teal-700" href={`/properties/${p._id}`}>{p.title}</Link><div className="text-xs text-slate-500">{p.city}</div></td><td className="p-2">{p.priceLabel||"—"}</td><td className="p-2">{num(p.viewsCount)}</td><td className="p-2">{num(p.leadsCount)}</td></tr>)}</tbody></table>{!data.top.length&&<p className="text-sm text-slate-500 mt-3">No listings to show.</p>}</div></div></section>;
}

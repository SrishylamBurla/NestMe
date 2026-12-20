"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { CheckCircle2, CircleAlert, Clock3, CalendarDays, RefreshCw } from "lucide-react";
import Link from "next/link";

const base="/api/admin/notifications";
const initial={view:"deliveries",state:"all",channel:"all",account:"all",page:1,q:""};
const field="min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900";
const button="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-teal-800 disabled:opacity-40";
const date=value=>value?new Date(value).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"}):"—";
const reasons={"email-auth":"Check email credentials","invalid-token":"Device token removed","provider-error":"Provider or service error","lease-expired":"Worker timed out · outcome unknown","recipient-rejected":"Recipient rejected","no-longer-eligible":"No longer eligible","provider-accepted":"Provider accepted"};
const names={missing:"Missing account",deleted:"Deleted account",inactive:"Inactive account",active:"Active account"};
function Select({label,value,options,onChange}){
  return <label className="grid gap-1 text-xs font-semibold text-slate-600">{label}
    <select className={field} value={value} onChange={e=>onChange(e.target.value)}>
      {options.map(v=><option key={v} value={v}>{v==="all"?"All":v[0].toUpperCase()+v.slice(1)}</option>)}
    </select>
  </label>;
}
function Status({value}){
  const tone=["failed","overdue","expired"].includes(value)?"bg-rose-50 text-rose-800":
    ["accepted","active"].includes(value)?"bg-teal-50 text-teal-900":"bg-amber-50 text-amber-900";
  return <span className={"inline-block rounded-full px-2.5 py-1 text-xs font-bold capitalize "+tone}>{value}</span>;
}
function Dashboard(){
  const [filters,setFilters]=useState(initial);
  const [draft,setDraft]=useState("");
  const [revision,setRevision]=useState(0);
  const [result,setResult]=useState(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const terms=filters.view==="terms";
  const key=new URLSearchParams({...filters,revision}).toString();
  const current=result?.key===key?result:null;
  const data=current?.data;
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      try{
        const r=await fetch(base+"?"+key,{cache:"no-store",signal:controller.signal});
        if(!r.ok)throw Error(r.status===403||r.status===401?"Administrator sign-in required.":"Could not load records. Please retry.");
        const data=await r.json();
        if(!controller.signal.aborted)setResult({key,data});
      }catch(e){if(!controller.signal.aborted)setResult({key,error:e.message});}
    }
    load();
    return ()=>controller.abort();
  },[key]);
  function change(patch){
    setFilters({...filters,page:1,...patch});
    setNotice("");
  }
  function reset(view,state="all"){
    setDraft("");change({...initial,view,state});
  }
  async function retry(row){
    if(busy || !window.confirm("Send one more "+row.channel+" reminder to "+(row.name||row.userRef)+" now? This uses the only manual retry."))return;
    setBusy(true);setNotice("");
    try{
      const res=await fetch(base,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row._id})});
      const body=await res.json();
      setNotice(res.ok?"Retry result · "+body.state:(body.message||"Could not retry."));
    }catch{setNotice("Outcome unknown. Check the latest delivery status.");}
    finally{setBusy(false);setRevision(v=>v+1);}
  }
  const s=data?.summary;
  const cards=[
    ["Accepted",s?.accepted,"accepted",CheckCircle2],
    ["Failed",s?.failed,"failed",CircleAlert],
    ["Awaiting retry",s?.retry,"retry",Clock3],
    ["Ending within 7 days",data?.upcoming,"upcoming",CalendarDays],
  ];
  return <div className="mx-auto max-w-6xl space-y-5 text-slate-900">
    <section className="rounded-2xl bg-gradient-to-br from-[#112639] to-[#095651] p-5 text-white sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-widest text-[#efc483]">Agent subscriptions</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Notification centre</h1></div>
        <button disabled={busy} onClick={()=>setRevision(v=>v+1)} className="flex items-center gap-2 rounded-lg border border-white/40 px-3 py-2 text-sm"><RefreshCw size={15}/> Refresh</button>
      </div>
      <p className="mt-4 text-sm text-teal-50">Delivery totals for the past 30 days · Upcoming terms by Indian calendar date</p>
      <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4">
        {cards.map(([label,n,state,Icon])=><button key={state} disabled={!data} onClick={()=>reset(state==="upcoming"?"terms":"deliveries",state)}
          className="rounded-xl border border-white/20 bg-white/10 p-3 text-left hover:bg-white/20">
          <span className="flex items-center justify-between text-2xl font-bold">{data?n||0:"—"}<Icon size={18} /></span>
          <span className="text-sm">{label}</span></button>)}
      </div>
      {data&&<div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-teal-50">
        <span>Email {data.flags.email?"on":"off"} · Push {data.flags.push?"on":"off"}</span>
        <span>{s.queued||0} queued · {s.sending||0} sending · {s.skipped||0} skipped</span>
        <button className="underline" onClick={()=>reset("terms","overdue")}>{data.overdue} overdue terms</button>
        <span>Updated {date(data.asOf)} IST</span></div>}
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap gap-2">
        {["deliveries","terms"].map(view=><button key={view} aria-pressed={filters.view===view} onClick={()=>reset(view)}
          className={"rounded-lg px-3 py-2.5 text-sm font-bold "+(view===filters.view?"bg-teal-800 text-white":"bg-slate-100 text-slate-600")}>
          {view==="terms"?"Subscriptions":"Delivery history"}</button>)}
      </div>
      <p className="my-3 text-sm leading-6 text-slate-600">{terms?"Overdue terms await expiry processing. Expired terms can include previous plans replaced by renewal. Missing means no matching user record.":"History covers retained jobs up to 90 days. Accepted means the provider took the message. Device or inbox receipt is unknown."}</p>
      <form onSubmit={e=>{e.preventDefault();change({q:draft.trim()});}} className="grid items-end gap-3 sm:grid-cols-2 xl:flex">
        <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold text-slate-600">Search
          <input type="search" maxLength={80} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Name, email or ID" className={field}/></label>
        <Select label="Status" value={filters.state} options={terms?["all","upcoming","overdue","expired","active","cancelled"]:["all","failed","retry","queued","sending","accepted","skipped"]} onChange={state=>change({state})}/>
        {!terms&&<Select label="Channel" value={filters.channel} options={["all","email","push"]} onChange={channel=>change({channel})}/>}
        <Select label="Account" value={filters.account} options={["all","active","inactive","deleted","missing"]} onChange={account=>change({account})}/>
        <div className="flex gap-2"><button className={button}>Search</button><button type="button" className={button} onClick={()=>reset(filters.view)}>Reset</button></div>
      </form>
      {notice&&<p role="status" className="mt-4 rounded-lg bg-slate-100 p-3 text-sm">{notice}</p>}
      {!current&&<p role="status" className="py-8">Loading records…</p>}
      {current?.error&&<p role="alert" className="py-6 text-rose-800">{current.error} <button onClick={()=>setRevision(v=>v+1)} className="underline">Try again</button></p>}
      {data&&<>
        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm text-slate-600"><strong>{data.total} records</strong><span>All times IST</span></div>
        {!data.rows.length&&<div className="py-10 text-center text-sm text-slate-600">No matching records. <button className="underline" onClick={()=>reset(filters.view)}>Clear filters</button></div>}
        <ul className="mt-2 divide-y divide-slate-200 border-t border-slate-200">
          {data.rows.map(row=>{
            const status=terms?(row.status==="active" && row.endDate<=data.asOf?"overdue":row.status):row.state;
            return <li key={row._id} className="grid items-center gap-3 py-4 text-sm [overflow-wrap:anywhere] md:grid-cols-[1.2fr_1fr_1fr]">
              <div><strong>{row.name||names[row.account]}</strong>
                <p className="mt-1 text-xs text-slate-600">{row.name&&names[row.account]+" · "}{row.userRef}</p></div>
              <div><p className="font-semibold capitalize">{terms?row.plan+" plan":row.channel+" · "+row.stage}</p>
                <p className="text-xs leading-5 text-slate-600">{terms?"End":"Updated"} · {date(terms?row.endDate:row.updatedAt)}</p>
                {!terms&&<p className="text-xs text-slate-600">{row.attempts} attempts {row.manualAt?"· Manual retry used":""}</p>}</div>
              <div><Status value={status}/>
                {!terms&&row.reason&&<p className="mt-1 text-xs text-slate-600">{reasons[row.reason]||row.reason}</p>}
                {row.retryable&&<button disabled={busy} onClick={()=>retry(row)} className={button+" mt-2 block"}>Retry once</button>}</div>
            </li>;
          })}
        </ul>
        {(filters.page>1||data.total>15)&&<nav aria-label="History pages" className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-sm">
          <button className={button} disabled={filters.page<=1} onClick={()=>change({page:filters.page-1})}>Previous</button>
          <span>Page {filters.page}</span>
          <button className={button} disabled={filters.page*15>=data.total} onClick={()=>change({page:filters.page+1})}>Next</button>
        </nav>}
      </>}
    </section>
  </div>;
}

export default function NotificationsAdmin(){
  const {user,isLoading}=useAuth();
  if(isLoading&&!user)return <p>Checking access…</p>;
  if(user?.role!=="admin")return <p>Administrator access required. <Link className="underline" href="/login">Sign in</Link></p>;
  return <Dashboard key={user._id}/>;
}

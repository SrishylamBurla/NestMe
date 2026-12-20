"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ShieldCheck, MonitorSmartphone, Clock3, KeyRound, ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const panel="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const input="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-base";
const actionStyle="rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50";
const stamp=value=>new Date(value).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"});
const names={"google.com":"Google",phone:"Mobile",password:"Password",rotation:"Session renewed",registration:"Registration",legacy:"Existing session","email code":"Email code"};

function Security({user}){
  const [data,setData]=useState(null);
  const [refresh,setRefresh]=useState(0);
  const [pending,setPending]=useState(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const admin=user.role==="admin";
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      try {
        const res=await fetch("/api/auth/security",{cache:"no-store",signal:controller.signal});
        if(!res.ok)throw Error(res.status===401?"Session expired. Sign in again.":"Unable to load your sessions.");
        const next=await res.json();
        if(!controller.signal.aborted)setData(next);
      }catch(err){if(!controller.signal.aborted)setError(err.message);}
    }
    load();
    return ()=>controller.abort();
  },[refresh]);

  function choose(action,session){
    setPending({action,session});
    setNotice("");setError("");
  }
  async function submit(e){
    e.preventDefault();
    if(busy)return;
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    e.currentTarget.reset();
    setBusy(true);setError("");
    try{
      const res=await fetch("/api/auth/security",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...fields,action:pending.action,id:pending.session?.id})});
      const result=await res.json();
      if(!res.ok)throw Error(result.message||"Action failed. Try again.");
      setPending(null);
      setNotice(result.message||"Other sessions signed out.");
      setData(null);
      setRefresh(v=>v+1);
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }

  return <>
    <div className={panel}>
      <div className="flex gap-3"><ShieldCheck className="shrink-0 text-teal-700"/>
        <div><h2 className="font-bold">{admin?"Authenticator enabled":"Account access"}</h2>
        <p className="mt-1 text-sm text-slate-600">{admin?"Admin sessions expire after 30 minutes.":"Review how you sign in and where your account is open."}</p></div>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {[["Sign-in methods","/me/sign-in-methods"],[user.hasPassword?"Change password":"Set password by email",user.hasPassword?"/me/edit":"/forgot-password"]].map(([title,url],i)=>i===1&&!user.email?null:
          <Link key={url} href={url} className="flex items-center gap-2 rounded-xl bg-teal-50 px-3 py-3 text-sm font-semibold text-teal-900"><KeyRound size={16}/>{title}<ChevronRight className="ml-auto" size={15}/></Link>)}
      </div>
    </div>
    {notice&&<p role="status" className="rounded-xl bg-teal-100 p-4 text-sm text-teal-900">{notice}</p>}
    {!pending&&error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error} <button className="underline" onClick={()=>{setError("");setRefresh(v=>v+1);}}>Retry</button></p>}
    {!data&&!error&&<p role="status">Loading security activity…</p>}
    {data&&<>
      <section className={panel}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><MonitorSmartphone size={20}/> Active sessions ({data.count})</h2>
        <p className="mt-1 text-xs leading-5 text-slate-600">Each sign-in creates a session. Device names are estimates. Last activity updates every five minutes.</p>
        {data.count>50&&<p>Showing the 50 most recent sessions.</p>}
        <ul className="my-2 divide-y divide-slate-100">{data.sessions.map(row=>
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-4">
            <div><p className="font-semibold">{row.device}</p><p className="mt-1 text-xs text-slate-600">{names[row.method]||row.method} · Last active {stamp(row.lastSeen)}</p>
              <p className="mt-1 text-xs text-slate-500">Expires {stamp(row.until)}</p></div>
            {row.current?<span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">This session</span>:
              <button className="py-2 text-sm font-bold text-red-700" onClick={()=>choose("revoke",row)}>Sign out</button>}
          </li>)}</ul>
        <button className={actionStyle} onClick={()=>choose("others")}>Sign out all other sessions</button>
      </section>
      <section className={panel}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Clock3 size={19}/> Recent activity</h2>
        <p className="mt-1 text-xs text-slate-500">Up to 30 events from the past 30 days. Times are local to this device.</p>
        <ul className="mt-4 max-h-80 divide-y divide-slate-100 overflow-y-auto">{data.history.map((row,i)=>
          <li key={i} className="py-3 text-sm">
            <p className="break-words font-semibold first-letter:uppercase">{row.kind==="session"?(names[row.method]||row.method)+(row.endedAt?" · Signed out":""):row.kind} {row.detail}</p>
            <p className="mt-1 text-xs text-slate-500">{row.device} · {stamp(row.createdAt)}</p>
          </li>)}</ul>
      </section>
      {!admin&&<button className="p-3 text-sm font-semibold text-red-800" onClick={()=>choose("delete")}>Request account deletion</button>}
    </>}
    {pending&&<dialog ref={node=>{if(node&&!node.open)node.showModal();}} aria-labelledby="confirm-title"
      className="m-auto max-h-[90dvh] w-[92%] max-w-md rounded-2xl bg-white p-5 text-slate-900 backdrop:bg-slate-950/60"
      onCancel={e=>{e.preventDefault();if(!busy){setPending(null);setError("");}}}>
      <form className="space-y-4" onSubmit={submit}>
        <h2 id="confirm-title" className="text-lg font-bold">{pending.action==="delete"?"Request account deletion?":pending.action==="others"?"Sign out all other sessions?":"Sign out "+pending.session.device+"?"}</h2>
        {pending.action==="delete"&&<>
          <p className="text-sm">Support will review your request and confirm your identity before any data is removed.</p>
          <label className="block text-sm">Type DELETE to request review<input className={input} required name="confirmation" pattern="DELETE"/></label>
        </>}
        {pending.action!=="revoke"&&(admin?<label className="block text-sm">Fresh authenticator code<input className={input} required name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}/></label>:
          user.hasPassword?<label className="block text-sm">Current NestMe password<input className={input} required name="password" type="password" autoComplete="current-password"/></label>:
          <p className="text-sm">Sign-in must be less than five minutes old.</p>)}
        {error&&<p className="text-sm text-red-800" role="alert">{error}</p>}
        <div className="flex gap-4"><button disabled={busy} className={actionStyle}>{busy?"Please wait…":pending.action==="delete"?"Send request":"Confirm sign out"}</button>
          <button type="button" disabled={busy} onClick={()=>{setPending(null);setError("");}}>Cancel</button></div>
      </form>
    </dialog>}
  </>;
}

export default function SecurityCentre(){
  const {user,isLoading}=useAuth();
  return <main className="min-h-screen bg-slate-50 pb-28 text-slate-900">
    <header className="bg-gradient-to-r from-[#11253b] to-[#0b4546] text-white">
      <div className="mx-auto max-w-2xl px-5 pb-10 pt-5">
        <Link href="/me" className="inline-flex items-center gap-2 text-sm font-semibold text-[#f2c680]"><ArrowLeft size={16}/> Back to profile</Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight">Security centre</h1>
      </div>
    </header>
    <div className="mx-auto -mt-4 max-w-2xl space-y-4 px-4">
      {isLoading?<p className={panel}>Checking account…</p>:user?<Security key={user._id} user={user}/>:<Link className={panel+" block"} href="/login?next=%2Fme%2Fsecurity">Sign in to review security →</Link>}
    </div>
  </main>;
}

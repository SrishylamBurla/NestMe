"use client";
import {useState} from "react";
import Link from "next/link";
import {useAuth} from "@/hooks/useAuth";
export default function SaveSearchButton({criteria,disabled}){
  const {user,isLoading}=useAuth();
  const [open,setOpen]=useState(false),[name,setName]=useState(""),[alerts,setAlerts]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  async function save(e){
    e.preventDefault();setBusy(true);setMessage("");
    try{
      const r=await fetch("/api/saved-searches",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,criteria,alertsEnabled:alerts})});
      const data=await r.json();if(!r.ok)throw new Error(data.message||"Unable to save search");
      setOpen(false);setName("");setAlerts(false);setMessage(data.search.trackingStatus==="too-broad"?"Saved. Narrow the search to enable alerts (over 250 matches).":"Search saved.");
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <div className="flex flex-wrap items-center gap-2">
    <Link href="/saved-searches" className="text-sm font-semibold text-teal-200">Saved searches</Link>
    <button type="button" disabled={disabled||isLoading} onClick={()=>{setOpen(true);setMessage("");}} className="rounded-xl border border-teal-300 px-3 py-2 text-sm text-teal-100 font-semibold hover:bg-white/10 disabled:opacity-50">Save search</button>
    {!open&&message&&<span role="status" className="text-xs text-slate-200">{message}</span>}
    {open&&<div className="fixed inset-0 z-[2000] bg-black/40 flex items-center justify-center p-4" onClick={()=>{if(!busy)setOpen(false);}}>
      <section role="dialog" aria-modal="true" aria-label="Save search" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl text-slate-900" onClick={e=>e.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 className="font-bold text-lg">Save this search</h2><button type="button" onClick={()=>setOpen(false)} disabled={busy} aria-label="Close">✕</button></div>
        {!user?<p className="mt-4 text-sm">Please <Link href="/login" className="text-teal-700 underline">sign in</Link> to save searches.</p>:<form onSubmit={save} className="space-y-4 mt-4">
          <label className="block text-sm">Search name<input autoFocus required maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="My next home" className="block w-full border rounded-lg p-2 mt-1"/></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={alerts} onChange={e=>setAlerts(e.target.checked)} className="mt-1"/>Notify me about new matches and price drops</label>
          <p className="text-xs text-slate-500">Saves the last applied filters, map area and drawn boundary. Existing matches become the initial baseline.</p>
          <button disabled={busy} className="bg-teal-700 text-white font-semibold rounded-xl w-full py-2 disabled:opacity-50">{busy?"Saving…":"Save search"}</button>
        </form>}
        {message&&<p role="alert" className="text-sm text-red-700 mt-3">{message}</p>}
      </section>
    </div>}
  </div>;
}

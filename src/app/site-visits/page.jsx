"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {Shell,api,button,primary,field,when,ErrorText} from "@/components/discovery/DiscoveryUI";
export default function Visits(){
 const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[tab,setTab]=useState("all"),[editing,setEditing]=useState(""),[date,setDate]=useState(""),[time,setTime]=useState("10:00");
 const [now, setNow] = useState(() => Date.now());
 useEffect(() => {
   const timer = setInterval(() => setNow(Date.now()), 30000);
   return () => clearInterval(timer);
 }, []);
 const load=async()=>setData(await api("/api/site-visits"));
 useEffect(() => {
   let active = true;
   api("/api/site-visits")
     .then(data => { if (active) setData(data); })
     .catch(error => { if (active) setError(error.message + " — sign in to see your visits."); });
   return () => { active = false; };
 }, []);
 async function action(id,action,startsAt){setBusy(true);setError("");try{await api("/api/site-visits/"+id,"PATCH",{action,...(startsAt?{startsAt}:{})});setEditing("");await load()}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <Shell title="Site visits" subtitle="Request, confirm, reschedule and manage property inspections. All times are in IST."><ErrorText error={error}/><div className="flex flex-wrap gap-2">{["all","buyer","host"].map(t=><button key={t} className={tab===t?primary:button} onClick={()=>setTab(t)}>{({all:"All visits",buyer:"My requests",host:"Incoming requests"})[t]}</button>)}<button className={button} onClick={()=>load().catch(e=>setError(e.message))}>Refresh</button></div>{!data&&!error&&<p>Loading visits…</p>}{data&&data.visits.filter(v=>tab==="all"||String(v[tab])===data.userId).map(v=>{const host=String(v.host)===data.userId,started=+new Date(v.startsAt)<=now,active=["requested","confirmed"].includes(v.status);return <article key={v._id} className="space-y-3 rounded-xl border bg-white p-4"><div className="flex flex-wrap justify-between gap-2"><div><Link href={`/properties/${v.property?._id||""}`} className="font-bold text-teal-800">{v.property?.title||"Unavailable property"}</Link><p className="text-sm text-slate-500">{host?"Incoming request":"My request"} · {when(v.startsAt)} IST</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-sm capitalize">{v.status}</span></div><p className="text-sm">Contact: {v.phone}</p>{v.note&&<p className="break-words text-sm text-slate-600">{v.note}</p>}<div className="flex flex-wrap gap-2">{host&&v.status==="requested"&&!started&&<button disabled={busy} className={primary} onClick={()=>action(v._id,"confirm")}>Confirm</button>}{host&&v.status==="requested"&&<button disabled={busy} className={button} onClick={()=>action(v._id,"decline")}>Decline</button>}{active&&<button disabled={busy} className={button} onClick={()=>{if(window.confirm("Cancel this visit?"))action(v._id,"cancel")}}>Cancel</button>}{!host&&active&&!started&&<button disabled={busy} className={button} onClick={()=>{setEditing(v._id);setDate("");setTime("10:00")}}>Reschedule</button>}{host&&v.status==="confirmed"&&started&&<button disabled={busy} className={primary} onClick={()=>action(v._id,"complete")}>Mark completed</button>}</div>{editing===v._id&&<form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();action(v._id,"reschedule",`${date}T${time}:00+05:30`)}}><input aria-label="New date" type="date" required value={date} onChange={e=>setDate(e.target.value)} className={`${field} !w-auto`}/><input aria-label="New time (IST)" type="time" step="1800" required value={time} onChange={e=>setTime(e.target.value)} className={`${field} !w-auto`}/><button disabled={busy} className={primary}>Request new slot</button></form>}</article>})}{data&&!data.visits.some(v=>tab==="all"||String(v[tab])===data.userId)&&<p className="rounded-xl bg-white p-5">No visits in this view. <Link href="/explore" className="text-teal-700">Explore properties</Link>.</p>}</Shell>
}

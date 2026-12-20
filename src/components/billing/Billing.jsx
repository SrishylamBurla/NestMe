"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export const card="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
export const button="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50";
export const link="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50";
export const money=row=>(row.currency==="USD"?"US$":"₹")+(row.amount/100).toLocaleString("en-IN");
export const date=value=>new Date(value).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST";

export async function request(path,body,signal){
  const res=await fetch("/api/"+path,{cache:"no-store",signal,...(body?{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)
  }:{})});
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data)throw Error(data?.message||"Unable to check your account. Please try again.");
  return data;
}

export function Shell({title,children,back="/me"}){
  return <main className="min-h-screen bg-[#f4f7f7] pb-24 text-slate-900">
    <header className="bg-gradient-to-br from-[#11253b] to-[#0b4546] text-white">
      <div className="mx-auto max-w-3xl px-5 pb-12 pt-5">
        <Link href={back} className="inline-flex items-center gap-2 text-sm font-semibold text-[#f4c780]"><ArrowLeft size={16}/> {back==="/me"?"Profile":"My plan"}</Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      </div>
    </header>
    <div className="mx-auto -mt-6 max-w-3xl space-y-4 px-4">{children}</div>
  </main>;
}

export function Benefits(){
  return <ul className="my-5 space-y-3 text-sm text-slate-700">{["Publish unlimited property listings","Manage enquiries and leads in your agent dashboard","Track listing views and plan site visits"].map(item=>
    <li className="flex gap-2" key={item}><Check size={18} className="shrink-0 text-teal-700"/>{item}</li>)}</ul>;
}

export function Account({children}){
  const {user,isLoading,isError}=useAuth();
  if(isLoading)return <div className={card}>Checking your account…</div>;
  if(isError)return <div role="alert" className={card}>Unable to load your account. Refresh to try again.</div>;
  if(!user)return <section className={card}><h2 className="text-xl font-bold">Start with one free listing</h2>
    <p className="mt-2 text-sm text-slate-600">Sign in to review your listing allowance and the agent plan.</p>
    <Benefits/><Link className={button} href="/login?next=%2Fsubscribe">Sign in to continue</Link></section>;
  if(user.role==="admin")return <section className={card}><p className="mb-4">Administrators manage plans from the dashboard.</p><Link className={button} href="/admin/subscriptions">Manage subscriptions</Link></section>;
  return <Load key={user._id} user={user}>{children}</Load>;
}

function Load({user,children}){
  const [data,setData]=useState(null);
  const [error,setError]=useState("");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    request("agent/subscribe",null,controller.signal).then(value=>{
      if(!controller.signal.aborted)setData(value);
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[attempt]);
  if(error)return <div className={card}><p role="alert">{error}</p><button className={link+" mt-4"} onClick={()=>{setError("");setAttempt(v=>v+1);}}>Retry</button></div>;
  if(!data)return <div role="status" className={card}>Loading plan and payments…</div>;
  if(data.status==="review" || (data.isActive&&!data.agentProfileId))return <div className={card}>Your subscription needs an account review. Please <Link className="underline" href="/support">contact support</Link> before paying again.</div>;
  return children(data,user);
}

export function Help(){
  return <div className="flex items-start gap-3 rounded-xl bg-teal-50 p-4 text-sm leading-6 text-teal-950"><ShieldCheck className="shrink-0" size={20}/>
    <p>Already paid? Check the order in <Link className="font-bold underline" href="/subscribe#payments">payment history</Link> before paying again. If you were charged and access is missing, <Link href="/support" className="font-bold underline">contact support</Link>.</p></div>;
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Building2, ReceiptText } from "lucide-react";
import { Account, Benefits, Shell, button, card, date, link, money, request } from "@/components/billing/Billing";

function Plan({data}){
  const [busy,setBusy]=useState("");
  const [notice,setNotice]=useState("");
  const [cancel,setCancel]=useState(false);
  const active=data.isActive;
  const count=data.access.count;
  const endingSoon=active && data.daysRemaining<=7;
  async function check(order){
    setBusy(order.reference);setNotice("");
    try{
      const result=await request("payment/reconcile",{provider:order.provider,reference:order.reference});
      if(result.status==="credited"){window.location.replace("/subscribe");return;}
      setNotice("Payment has not been confirmed. If you were charged, please wait and check again before paying.");
    }catch(e){setNotice(e.message);}
    finally{setBusy("");}
  }
  async function end(){
    setBusy("end");
    try{
      await request("agent/subscribe/cancel",{});
      window.location.replace("/subscribe");
    }catch(e){setNotice(e.message);setCancel(false);setBusy("");}
  }
  return <>
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><div className="rounded-xl bg-teal-50 p-3 text-teal-800"><Building2/></div>
          <div><p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Current plan</p>
            <h2 className="text-2xl font-bold">{active?"NestMe Agent":"Free"}</h2></div></div>
        <span className="rounded-full bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-800">{active?(data.daysRemaining===1?"Last 24 hours":data.daysRemaining+" days left"):count?"Free listing used":"1 listing available"}</span>
      </div>
      {!endingSoon && <p className="mt-5 text-sm leading-6 text-slate-600">{active?"Unlimited listings until "+date(data.subscription.endDate)+".":data.status==="expired"?"Your agent plan has expired. Your listings are still yours.":data.status==="cancelled"?"Agent access has ended. Your listings are still yours.":"Your account includes one property listing."}</p>}
      {endingSoon && <aside className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-slate-800">
        <strong className="block">Your plan ends on {date(data.subscription.endDate)}</strong>
        Renew early to keep your remaining days. Your listings stay saved if the plan expires.
      </aside>}
      <p className="mt-2 font-semibold">{count} {count===1?"property":"properties"} listed{active?" · Unlimited allowance":count?" · Upgrade to post more":""}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        {active&&<Link className={button} href={`/agents/${data.agentProfileId}/dashboard`}>Agent dashboard <ArrowUpRight size={16}/></Link>}
        <Link href={data.access.canPost?"/add-property":"/my-properties"} className={active?link:button}>{data.access.canPost?"List property":"Manage listings"}</Link>
      </div>
    </section>
    <section className={card}>
      <p className="text-xs font-bold uppercase tracking-widest text-teal-700">{active?"Extend access":"Agent plan"}</p>
      <h2 className="mt-2 text-2xl font-bold">{active?"Add 30 more days":"List without a limit"}</h2>
      {!active&&<Benefits/>}
      {data.gateways.length>0?<><p className="mt-4 text-lg font-bold text-teal-800">{data.gateways.map(money).join(" or ")} <span className="text-sm font-normal text-slate-600">for {data.termDays} days</span></p>
        <p className="mb-4 mt-1 text-sm text-slate-600">One-time payment. No automatic debit.{active?" Your remaining days carry over.":""}</p>
        <Link className={button} href="/checkout?plan=basic">{active?"Review renewal":"Review plan and pay"}</Link></>:
        <p className="mt-4 text-sm text-slate-600">Checkout is temporarily unavailable. <Link href="/support" className="underline">Contact support</Link></p>}
    </section>
    <section id="payments" className={card+" scroll-mt-5"}>
      <h2 className="flex items-center gap-2 text-xl font-bold"><ReceiptText size={21}/> Payment history</h2>
      <p className="mt-1 text-sm text-slate-600">Latest 20 orders. An open order does not confirm a charge.</p>
      {notice&&<p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="status">{notice}</p>}
      {!data.orders.length&&<p className="mt-5 text-sm text-slate-600">No payment orders yet.</p>}
      <ul className="mt-3 divide-y divide-slate-100">{data.orders.map(row=>
        <li key={row.reference} className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0"><p className="font-semibold">{money(row)} · {row.provider==="stripe"?"Stripe":"Razorpay"}</p>
            <p className="mt-1 text-xs text-slate-600">{date(row.creditedAt||row.createdAt)}</p>
            <p className="mt-1 text-xs text-slate-500">Order ending {row.reference.slice(-10)}</p></div>
          {row.status==="credited"?<span className="rounded-full bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800">Credited</span>:
            <button className={link} disabled={!!busy} onClick={()=>check(row)}>{busy===row.reference?"Checking…":"Check payment"}</button>}
        </li>)}</ul>
      <Link className="text-sm font-bold text-teal-800 underline" href="/support">Get payment help</Link>
    </section>
    {active&&<section className={card}><h2 className="font-bold">Ending your plan</h2><p className="my-2 text-sm text-slate-600">Your plan ends automatically on {date(data.subscription.endDate)}. No cancellation is needed to stop future charges.</p>
      {!cancel?<button className="min-h-11 text-sm font-semibold text-red-800" onClick={()=>setCancel(true)}>End access early</button>:
        <div className="mt-3 rounded-xl bg-red-50 p-4 text-sm text-red-950"><p>End agent access immediately? You will lose remaining days and dashboard access. Your listings stay in your account. This action does not issue a refund.</p>
          <div className="mt-4 flex flex-wrap gap-2"><button disabled={!!busy} className={link} onClick={()=>setCancel(false)}>Keep plan</button>
          <button disabled={!!busy} className="rounded-xl bg-red-800 px-4 py-3 font-bold text-white" onClick={end}>End access now</button></div></div>}
    </section>}
  </>;
}

export default function Subscribe(){
  return <Shell title="Plan & payments"><Account>{data=><Plan data={data}/>}</Account></Shell>;
}

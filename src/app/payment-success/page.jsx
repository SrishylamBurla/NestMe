"use client";
import Link from "next/link";
import { Suspense,useEffect,useState } from "react";
import { useSearchParams } from "next/navigation";
import { Shell,Help,card,button,request } from "@/components/billing/Billing";

function Verify({reference}){
  const [pending,setPending]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    async function verify(){
      try{
        const result=await request("payment/stripe/verify",{sessionId:reference},controller.signal);
        if(!result.success)throw Error();
        if(!controller.signal.aborted)window.location.replace("/subscribe");
      }catch{if(!controller.signal.aborted)setPending(true);}
    }
    verify();
    return ()=>controller.abort();
  },[reference]);
  return <div className={card} role="status">{pending?<><p className="mb-4">We could not confirm payment yet. Check the order in your account.</p><Link className={button} href="/subscribe#payments">Review payments</Link></>:"Confirming payment with Stripe…"}</div>;
}
function Result(){
  const id=useSearchParams().get("session_id");
  return id&&/^cs_[a-zA-Z0-9_]{1,252}$/.test(id)?<Verify key={id} reference={id}/>:<p className={card}>Missing or invalid payment session.</p>;
}
export default function Page(){
  return <Shell title="Payment status" back="/subscribe"><Suspense fallback={<p className={card}>Loading…</p>}><Result/></Suspense><Help/></Shell>;
}

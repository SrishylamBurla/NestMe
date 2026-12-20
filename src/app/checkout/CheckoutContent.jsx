"use client";

import Link from "next/link";
import Script from "next/script";
import { useSearchParams } from "next/navigation";
import { useRef,useState } from "react";
import { Account,Benefits,Help,Shell,button,card,date,money,request } from "@/components/billing/Billing";

function Checkout({user,data}){
  const [selected,setSelected]=useState(data.gateways[0]?.id);
  const [state,setState]=useState("idle");
  const [ready,setReady]=useState(false);
  const [error,setError]=useState("");
  const lock=useRef(false);
  const gateway=data.gateways.find(g=>g.id===selected);
  const busy=state!=="idle";
  if(!gateway)return <div className={card}>Checkout is unavailable. <Link href="/subscribe" className="underline">Review your plan</Link></div>;
  const razor=gateway.id==="razorpay";
  const configured=Boolean(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID);
  function reset(message){
    lock.current=false;setState("idle");setError(message);
  }
  async function pay(){
    if(lock.current)return;
    lock.current=true;setError("");setState("opening");
    try{
      if(!razor){
        const {url}=await request("payment/stripe/create",{plan:"basic"});
        if(new URL(url).origin!=="https://checkout.stripe.com")throw Error("Stripe checkout is unavailable.");
        window.location.assign(url);return;
      }
      if(!window.Razorpay)throw Error("Razorpay is still loading. Refresh to try again.");
      const order=await request("payment/create-order",{plan:"basic"});
      if(!order.id||order.amount!==gateway.amount||order.currency!==gateway.currency)throw Error("The order did not match your plan. Refresh to try again.");
      let submitted=false;
      const checkout=new window.Razorpay({
        key:process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,order_id:order.id,amount:order.amount,currency:order.currency,
        name:"NestMe",description:"Agent plan · 30 days",prefill:{name:user.name,email:user.email},theme:{color:"#0f766e"},
        modal:{ondismiss:()=>{if(!submitted)reset("Checkout closed. If you were charged, check payment history first.");}},
        handler:async proof=>{
          if(submitted)return;
          submitted=true;setState("verifying");
          try{
            if(proof.razorpay_order_id!==order.id)throw Error();
            const result=await request("payment/verify",proof);
            if(!result.success)throw Error();
            window.location.replace("/subscribe");
          }catch{
            setState("pending");
            setError("Payment confirmation is pending. Check payment history before paying again.");
          }
        }
      });
      checkout.open();
    }catch(e){reset(e.message||"Could not open checkout.");}
  }
  return <>
    {data.gateways.some(g=>g.id==="razorpay")&&<Script src="https://checkout.razorpay.com/v1/checkout.js" onReady={()=>setReady(true)} onError={()=>setError("Razorpay could not load. Check your connection or content blocker.")}/>}
    <section className={card}>
      <p className="text-xs font-bold uppercase tracking-widest text-teal-700">{data.isActive?"Renewal":"New subscription"}</p>
      <h2 className="mt-2 text-2xl font-bold">NestMe Agent</h2>
      <Benefits/>
      <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">{data.isActive?"Adds 30 days after "+date(data.subscription.endDate):"30 days from confirmed payment"}. No automatic renewal.</p>
      <fieldset disabled={busy} className="mt-5 space-y-2">
        <legend className="mb-2 font-bold">Payment method</legend>
        {data.gateways.map(g=><label key={g.id} className={"flex cursor-pointer flex-wrap items-center gap-3 rounded-xl border p-4 "+(selected===g.id?"border-teal-700 bg-teal-50":"border-slate-200")}>
          <input type="radio" name="gateway" className="accent-teal-700" checked={selected===g.id} onChange={()=>{setSelected(g.id);setError("");}}/>
          <span className="font-semibold">{g.name}</span>{g.test&&<span className="text-xs font-bold text-amber-800">Test mode</span>}
          <strong className="ml-auto">{money(g)}</strong>
        </label>)}
      </fieldset>
      <div className="my-5 flex justify-between text-lg font-bold"><span>Total today</span><span>{money(gateway)}</span></div>
      {error&&<p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="alert">{error}</p>}
      {state==="pending"?<Link className={button} href="/subscribe#payments">Check order status</Link>:
        <button className={button+" w-full"} disabled={busy||(razor&&(!ready||!configured))} onClick={pay}>
          {state==="verifying"?"Verifying payment…":busy?"Opening checkout…":razor&&!configured?"Payment key unavailable":razor&&!ready?"Loading Razorpay…":(gateway.test?"Test payment ":"Pay ")+money(gateway)}</button>}
    </section>
    <Help/>
  </>;
}
export default function CheckoutContent(){
  const params=useSearchParams();
  return <Shell title="Review your order" back="/subscribe">{params.get("plan")!=="basic"?<p className={card}>Choose an available plan from <Link className="underline" href="/subscribe">Plan & payments</Link>.</p>:
    <Account>{(data,user)=><Checkout data={data} user={user}/>}</Account>}</Shell>;
}

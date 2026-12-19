"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
export const button="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50";
export const primary="inline-flex min-h-10 items-center justify-center rounded-lg bg-teal-600 hover:bg-teal-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
export const field="w-full min-w-0 min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm";
export const money=n=>Number.isFinite(n)?new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n):"—";
export const when=v=>new Date(v).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"});
export async function api(path,method="GET",body){
 const res=await fetch(path,{method,credentials:"same-origin",cache:"no-store",...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error(data.message||`Request failed (${res.status})`);
 return data;
}
const destinations = [["/explore","Explore"],["/compare","Compare"],["/shortlists","Shortlists"],["/site-visits","Site visits"],["/locality-insights","Localities"],["/saved-searches","Alerts"]];
export function Shell({title,subtitle,children}){
 const pathname=usePathname();
 return <main className="min-h-screen bg-slate-50 text-slate-900">
  <header className="nm-brand-header text-white">
   <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
    <Link href="/" className="inline-flex items-center gap-2 font-bold text-white"><Image src="/splashlogo.png" width={36} height={36} alt=""/><span>NestMe<span className="text-nestme-gold">.</span></span></Link>
    <h1 className="mt-4 text-2xl leading-tight font-bold sm:text-4xl">{title}</h1>
    {subtitle&&<p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200">{subtitle}</p>}
   </div>
  </header>
  <nav aria-label="Property tools" className="border-b border-slate-200 bg-white">
   <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 px-4 sm:gap-x-5 sm:px-6">
    {destinations.map(([href,label])=><Link key={href} href={href} aria-current={pathname===href?"page":undefined} className={`inline-flex min-h-11 items-center border-b-2 px-1 text-sm font-semibold ${pathname===href?"border-teal-600 text-teal-800":"border-transparent text-slate-600 hover:text-teal-700"}`}>{label}</Link>)}
   </div>
  </nav>
  <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6 sm:py-7">{children}</div>
 </main>;
}
export function ErrorText({error}){return error?<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>:null}
export function MiniProperty({property:p,children}){
 return <article className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border bg-white p-3">{p.images?.[0]?.url?<Image alt="" src={p.images[0].url} width={192} height={160} unoptimized loading="lazy" className="h-20 w-24 shrink-0 rounded-lg object-cover"/>:<div className="h-20 w-24 rounded-lg bg-slate-100"/>}<div className="min-w-0 flex-1"><Link className="break-words font-semibold text-teal-800" href={`/properties/${p._id}`}>{p.title}</Link><p className="text-sm font-bold">{p.priceLabel?`₹ ${p.priceLabel.replace(/^₹\s*/,"")}`:money(p.priceValue)}</p><p className="break-words text-xs text-slate-500">{[p.address,p.city,p.listingType].filter(Boolean).join(" · ")}</p></div>{children}</article>
}

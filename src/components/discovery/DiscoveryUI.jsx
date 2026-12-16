"use client";
import Link from "next/link";
import Image from "next/image";
export const button="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 disabled:opacity-50";
export const primary="rounded-lg bg-teal-700 hover:bg-teal-800 nm-brand-action px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
export const field="w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm";
export const money=n=>Number.isFinite(n)?new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n):"—";
export const when=v=>new Date(v).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"});
export async function api(path,method="GET",body){
 const res=await fetch(path,{method,credentials:"same-origin",cache:"no-store",...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error(data.message||`Request failed (${res.status})`);
 return data;
}
export function Shell({title,subtitle,children}){
 return <main className="min-h-screen bg-slate-50 text-slate-900"><header className="nm-brand-header text-white"><div className="mx-auto max-w-7xl px-4 py-4"><Link href="/" className="text-xs font-bold text-nestme-gold">← NestMe home</Link><h1 className="mt-1 text-2xl font-bold">{title}</h1><p className="text-sm text-slate-200">{subtitle}</p><nav className="mt-3 flex flex-wrap gap-2 text-sm font-medium text-teal-800">{[["/explore","Explore"],["/compare","Compare"],["/shortlists","Shortlists"],["/site-visits","Site visits"],["/locality-insights","Locality insights"],["/saved-searches","Alerts"]].map(([href,label])=><Link className="rounded-lg bg-teal-50 hover:bg-teal-100 px-3 py-2" key={href} href={href}>{label}</Link>)}</nav></div></header><div className="mx-auto max-w-7xl space-y-4 px-4 py-5">{children}</div></main>
}
export function ErrorText({error}){return error?<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>:null}
export function MiniProperty({property:p,children}){
 return <article className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border bg-white p-3">{p.images?.[0]?.url?<Image alt="" src={p.images[0].url} width={192} height={160} unoptimized loading="lazy" className="h-20 w-24 shrink-0 rounded-lg object-cover"/>:<div className="h-20 w-24 rounded-lg bg-slate-100"/>}<div className="min-w-0 flex-1"><Link className="break-words font-semibold text-teal-800" href={`/properties/${p._id}`}>{p.title}</Link><p className="text-sm font-bold">{p.priceLabel?`₹ ${p.priceLabel.replace(/^₹\s*/,"")}`:money(p.priceValue)}</p><p className="break-words text-xs text-slate-500">{[p.address,p.city,p.listingType].filter(Boolean).join(" · ")}</p></div>{children}</article>
}

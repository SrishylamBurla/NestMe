"use client";
import Link from "next/link";
import { useGetAdminPropertiesQuery } from "@/store/services/AdminPropertiesApi";
import { useAuth } from "@/hooks/useAuth";
import { isValidLocation, parsePriceLabel } from "@/lib/propertyValidation";
export default function PropertyQuality(){
  const {user,isLoading:authLoading}=useAuth();
  const {data,isLoading,isError,refetch}=useGetAdminPropertiesQuery(undefined,{skip:user?.role!=="admin"});
  if(authLoading)return <p className="p-6">Checking access…</p>;
  if(user?.role!=="admin")return <p className="p-6">Administrator access required.</p>;
  const properties=data?.properties||[];
  const issues=p=>{const out=[];if(!isValidLocation(p.location))out.push("Missing or invalid map coordinates");const parsed=parsePriceLabel(p.priceLabel);if(!(p.priceValue>0)||parsed!==null&&Math.abs(parsed-p.priceValue)>0.01)out.push("Check numeric price");return out;};
  const flagged=properties.filter(p=>issues(p).length);
  return <main className="p-4 sm:p-6 max-w-6xl mx-auto space-y-4"><Link href="/admin/properties" className="text-sm font-semibold text-teal-700">← Properties</Link><div className="flex justify-between items-center gap-3"><h1 className="text-2xl font-bold">Property data quality</h1><button onClick={refetch} className="border rounded-lg px-3 py-2">Refresh</button></div><p className="text-sm text-slate-600">Review missing coordinates and numeric price mismatches. Valid coordinates still need verification against the actual property address. No automatic location or price changes are made.</p>{isLoading?<p>Loading…</p>:isError?<p role="alert">Unable to load properties.</p>:<><p className="font-semibold">{flagged.length} flagged of {properties.length} returned properties</p>{flagged.length===0&&<p>No automatic checks flagged a listing.</p>}<div className="grid gap-3">{flagged.map(p=><article key={p._id} className="bg-white border rounded-xl p-4 flex flex-wrap justify-between items-center gap-3"><div className="min-w-0"><h2 className="font-bold break-words">{p.title}</h2><p className="text-sm text-slate-600">{p.address}, {p.city}</p><p className="text-sm text-amber-800">{issues(p).join(" · ")}</p><p className="text-xs text-slate-500">Saved coordinates: {p.location?.lat??"missing"}, {p.location?.lng??"missing"} · Price: {p.priceLabel} / ₹{p.priceValue}</p></div><Link href={`/admin/properties/edit/${p._id}`} className="bg-slate-900 text-white rounded-lg px-4 py-2 text-sm">Review and correct</Link></article>)}</div></>}</main>;
}

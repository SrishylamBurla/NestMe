"use client";
import { Suspense, useEffect, useState } from "react";
import {useSearchParams} from "next/navigation";
import {Shell,api,field,primary,money,ErrorText} from "@/components/discovery/DiscoveryUI";
function Insights() {
  const params = useSearchParams();
  const [city, setCity] = useState(() => params.get("city") || "Hyderabad");
  const [state, setState] = useState(() => params.get("state") || "Telangana");
  const [locality, setLocality] = useState(() => params.get("locality") || "");
  const [type, setType] = useState("sale");
  const [kind, setKind] = useState("apartment");
  const [submitted, setSubmitted] = useState(() => ({
    query: new URLSearchParams({
      city, state, locality, listingType: type, propertyType: kind,
    }).toString(),
  }));
  const [response, setResponse] = useState(null);
  const busy = response?.request !== submitted;
  const data = busy ? null : response.data;
  const error = busy ? "" : response.error;

  useEffect(() => {
    let active = true;
    api("/api/properties/locality-insights?" + submitted.query)
      .then((data) => {
        if (active) setResponse({ request: submitted, data, error: "" });
      })
      .catch((error) => {
        if (active) setResponse({
          request: submitted,
          data: null,
          error: error.message || "Unable to load locality insights",
        });
      });
    return () => { active = false; };
  }, [submitted]);

  function load() {
    setSubmitted({
      query: new URLSearchParams({
        city, state, locality, listingType: type, propertyType: kind,
      }).toString(),
    });
  }
 return <Shell title="Locality & city insights" subtitle="Explore current NestMe asking-price statistics. These are not transaction prices or independent valuations."><form onSubmit={e=>{e.preventDefault();load()}} className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"><label className="text-sm">City<input required maxLength={100} className={field} value={city} onChange={e=>setCity(e.target.value)}/></label><label className="text-sm">State (optional)<input maxLength={100} className={field} value={state} onChange={e=>setState(e.target.value)}/></label><label className="text-sm">Locality (address contains)<input maxLength={100} className={field} value={locality} onChange={e=>setLocality(e.target.value)}/></label><label className="text-sm">Purpose<select className={field} value={type} onChange={e=>setType(e.target.value)}>{["sale","rent","lease"].map(v=><option key={v}>{v}</option>)}</select></label><label className="text-sm">Type<select className={field} value={kind} onChange={e=>setKind(e.target.value)}>{["apartment","villa","plot","commercial"].map(v=><option key={v}>{v}</option>)}</select></label><button disabled={busy} className={`${primary} self-end`}>{busy?"Loading…":"View insights"}</button></form><ErrorText error={error}/>{data&&<><div className="rounded-xl border bg-white p-4"><h2 className="font-bold">{data.locality?`${data.locality} · `:""}{data.city} · {data.listingType} · {data.propertyType}</h2><p className="text-sm text-slate-600">{data.total} active listings; {data.sample.pricedCount} usable prices from {data.sample.count} sampled listings.</p>{data.truncated&&<p className="text-xs text-amber-800">Statistics use a capped sample of 1,000 listings.</p>}{data.sample.pricedCount<5?<p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Limited data: at least five usable asking prices are needed to display summary figures.</p>:<div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Median asking price",data.sample.median],["Lowest asking price",data.sample.min],["Highest asking price",data.sample.max],["Median asking price / sq ft",data.sample.areaSample>=5?data.sample.medianPerSqFt:null]].map(([label,value])=><div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-bold text-teal-800">{money(value)}</p></div>)}</div>}<p className="mt-3 text-xs text-slate-500">Snapshot: {new Date(data.asOf).toLocaleString("en-IN")} · {data.source}</p></div><section className="rounded-xl border bg-white p-4"><h2 className="font-bold">Explore nearby amenities</h2><p className="text-sm text-slate-500">External maps can help you verify nearby services and actual travel times.</p><div className="mt-3 flex flex-wrap gap-2">{["Schools","Hospitals","Metro stations","Supermarkets","Parks"].map(label=><a key={label} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-2 text-sm text-teal-800" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(`${label} in ${data.locality?data.locality+", ":""}${data.city}, ${data.state}, India`)}>{label} ↗</a>)}</div></section></>}</Shell>
}
export default function Locality(){return <Suspense fallback={<p>Loading…</p>}><Insights/></Suspense>}

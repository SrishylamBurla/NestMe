"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {useCompareIds,saveCompare} from "@/components/discovery/CompareButton";
import {Shell,api,button,money,ErrorText} from "@/components/discovery/DiscoveryUI";
import {parsePriceLabel} from "@/lib/propertyValidation";
function CompareContent() {
  const router = useRouter();
  const params = useSearchParams();
  const storedIds = useCompareIds();
  const urlIds = params.getAll("id").slice(0, 4);
  const ids = urlIds.length ? urlIds : storedIds;
  const query = new URLSearchParams(ids.map((id) => ["id", id])).toString();
  const [response, setResponse] = useState(null);
  const busy = Boolean(query) && response?.query !== query;
  const items = !query || busy ? [] : response.items;
  const error = !query || busy ? "" : response.error;

  useEffect(() => {
    if (!query) return;
    let active = true;
    api("/api/properties/compare?" + query)
      .then((data) => {
        if (active) setResponse({
          query, items: Array.isArray(data.properties) ? data.properties : [], error: "",
        });
      })
      .catch((error) => {
        if (active) setResponse({
          query, items: [], error: error.message || "Unable to load comparison",
        });
      });
    return () => { active = false; };
  }, [query]);

  function updateIds(next) {
    saveCompare(next);
    if (urlIds.length) router.replace("/compare", { scroll: false });
  }
  const remove = (id) => updateIds(ids.filter((current) => current !== id));
 const validPrice=p=>{const v=parsePriceLabel(p.priceLabel);return Number.isFinite(p.priceValue)&&p.priceValue>0&&(v===null||Math.abs(v-p.priceValue)<0.01)};
 const rows=[["Listing purpose",p=>p.listingType],["Property type",p=>p.propertyType],["Location",p=>[p.address,p.city,p.state].filter(Boolean).join(", ")],["Asking price",p=>validPrice(p)?money(p.priceValue):"Confirm with owner"],["Bedrooms",p=>p.beds],["Bathrooms",p=>p.baths],["Area (sq ft)",p=>p.areaSqFt],["Price / sq ft",p=>validPrice(p)&&p.areaSqFt>0?money(p.priceValue/p.areaSqFt):"—"],["Furnishing",p=>p.furnishing],["Facing",p=>p.facing],["Amenities",p=>p.amenities?.join(", ")||"Not specified"]];
 return <Shell title="Compare properties" subtitle="Compare up to four available properties. Sale and rental prices are not directly comparable."><ErrorText error={error}/><div className="flex flex-wrap gap-2"><Link className={button} href="/explore">Add properties</Link><Link className={button} href="/shortlists">Manage shortlists</Link>{ids.length>0&&<button className={button} onClick={()=>updateIds([])}>Clear comparison</button>}</div>{busy?<p>Loading comparison…</p>:!items.length?<p className="rounded-xl bg-white p-5">Select Compare on a property details page or in Explore.</p>:<><p className="text-sm text-slate-600">{items.length} available listings{items.length<ids.length?" · Some selected listings are no longer available.":""}</p><div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full min-w-[540px] text-sm"><thead><tr><th className="p-3 text-left">Property</th>{items.map(p=><th key={p._id} className="min-w-44 p-3 text-left align-top">{p.images?.[0]?.url&&<Image src={p.images[0].url} alt="" width={480} height={224} unoptimized loading="lazy" className="mb-2 h-28 w-full rounded-lg object-cover"/>}<Link className="text-teal-800" href={`/properties/${p._id}`}>{p.title}</Link><button className="mt-2 block text-xs text-red-700" onClick={()=>remove(p._id)}>Remove</button></th>)}</tr></thead><tbody>{rows.map(([label,get])=><tr key={label} className="border-t"><th className="bg-slate-50 p-3 text-left font-medium">{label}</th>{items.map(p=><td key={p._id} className="p-3 capitalize">{get(p)??"—"}</td>)}</tr>)}</tbody></table></div></>}</Shell>
}

export default function Compare() {
  return <Suspense fallback={<p className="p-5">Loading comparison…</p>}>
    <CompareContent />
  </Suspense>;
}

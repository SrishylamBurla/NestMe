"use client";
import { useState } from "react";
import { normalizeLocation } from "@/lib/propertyValidation";

export default function CoordinateEntry({ position, onSelect }) {
  const [lat,setLat]=useState(position?.lat??"");
  const [lng,setLng]=useState(position?.lng??"");
  const [error,setError]=useState("");
  function apply(){
    try {onSelect(normalizeLocation(lat,lng));setError("");}catch(e){setError(e.message);}
  }
  return <details className="rounded-xl border border-slate-200 p-3 text-sm">
    <summary className="cursor-pointer font-semibold text-teal-800">Enter exact coordinates manually</summary>
    <p className="mt-2 text-xs text-slate-600">Use the actual property latitude and longitude, not your current location unless the property is there.</p>
    <div className="mt-2 grid grid-cols-2 gap-2">
      <label>Latitude<input className="mt-1 w-full rounded-lg border p-2" inputMode="decimal" value={lat} onChange={e=>setLat(e.target.value)} placeholder="17.385"/></label>
      <label>Longitude<input className="mt-1 w-full rounded-lg border p-2" inputMode="decimal" value={lng} onChange={e=>setLng(e.target.value)} placeholder="78.4867"/></label>
    </div>
    <button type="button" onClick={apply} className="mt-2 rounded-lg bg-teal-700 px-3 py-2 font-semibold text-white">Use coordinates</button>
    {error&&<p role="alert" className="mt-1 text-red-700">{error}</p>}
  </details>;
}

"use client";

import dynamic from "next/dynamic";
import { isValidLocation } from "@/lib/propertyValidation";

const PropertyLocationMap = dynamic(() => import("./maps/PropertyLocationMap"), {
  ssr: false,
  loading: () => <div role="status" className="grid h-full place-items-center bg-slate-50 text-sm text-slate-600">Loading property map…</div>,
});

export default function PropertyLocation({ location }) {
  if (!isValidLocation(location)) return <p className="p-4 text-sm text-slate-500">Exact property location is not available.</p>;

  const position = {lat:Number(location.lat),lng:Number(location.lng)};
  const key = `${position.lat},${position.lng}`;
  const mapLink = `https://www.openstreetmap.org/?mlat=${position.lat}&mlon=${position.lng}#map=16/${position.lat}/${position.lng}`;

  return <div className="min-w-0">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-semibold">Location</h2>
      <a href={mapLink} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-teal-800 underline-offset-4 hover:underline">Open map <span aria-hidden="true">↗</span></a>
    </div>
    <div role="region" aria-label="Map showing saved property location" className="relative z-0 h-[300px] w-full overflow-hidden rounded-xl border border-slate-200 sm:h-[400px]">
      <PropertyLocationMap key={key} position={position}/>
    </div>
    <p className="mt-2 break-words text-xs text-slate-500">Saved coordinates: {position.lat.toFixed(6)}, {position.lng.toFixed(6)}. Confirm the exact location with the listing owner.</p>
  </div>;
}

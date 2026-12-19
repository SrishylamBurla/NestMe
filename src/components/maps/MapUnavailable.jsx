"use client";
import { MapPinOff } from "lucide-react";

export default function MapUnavailable({ message = "The map is temporarily unavailable.", onRetry, onListView, children }) {
  return <div role="status" className="flex h-full min-h-48 w-full flex-col items-center justify-center gap-3 bg-slate-50 p-5 text-center text-slate-700">
    <MapPinOff aria-hidden="true" className="h-8 w-8 text-teal-700" />
    <p className="max-w-sm font-semibold">Map unavailable</p>
    <p className="max-w-sm text-sm">{message}</p>
    {(onRetry || onListView) && <div className="flex flex-wrap justify-center gap-2">
      {onListView && <button type="button" onClick={onListView} className="min-h-11 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800">View listings</button>}
      {onRetry && <button type="button" onClick={onRetry} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100">Retry map</button>}
    </div>}
    {children}
  </div>;
}

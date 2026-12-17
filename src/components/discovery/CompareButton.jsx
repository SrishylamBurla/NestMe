"use client";
import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { MAX_COMPARISON_IDS, normalizeCompareIds } from "@/lib/comparisonSelection";
const key = "nestme.compare.v1";
const eventName = "nestme-compare";
let memoryIds = [];
let memoryOnly = false;
export function readCompare() {
  if (memoryOnly) return memoryIds;
  try {
    return normalizeCompareIds(JSON.parse(window.localStorage.getItem(key) || "[]"));
  } catch {
    return memoryIds;
  }
}
export function saveCompare(ids) {
  memoryIds = normalizeCompareIds(ids);
  try {
    window.localStorage.setItem(key, JSON.stringify(memoryIds));
    memoryOnly = false;
  } catch {
    memoryOnly = true;
  }
  window.dispatchEvent(new Event(eventName));
}
function subscribe(notify) {
  const onStorage = (event) => {
    if (event.key === key || event.key === null) notify();
  };
  window.addEventListener(eventName, notify);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(eventName, notify);
    window.removeEventListener("storage", onStorage);
  };
}
const getSnapshot = () => JSON.stringify(readCompare());
const getServerSnapshot = () => "[]";
export function useCompareIds() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo(() => JSON.parse(snapshot), [snapshot]);
}
export default function CompareButton({ id }) {
  const ids = useCompareIds();
  const normalized = normalizeCompareIds([id])[0];
  if (!normalized) return null;
  const selected = ids.includes(normalized);
  const full = ids.length >= MAX_COMPARISON_IDS;
  return <span className="inline-flex flex-wrap items-center gap-2">
    <button type="button" aria-pressed={selected} disabled={!selected && full} onClick={() => saveCompare(selected ? ids.filter(x => x !== normalized) : [...ids, normalized])} className="rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-semibold text-teal-800 disabled:opacity-50">
      {selected ? "✓ Comparing" : full ? "Compare full" : "+ Compare"}
    </button>
    {ids.length > 0 && <Link className="text-xs font-semibold text-teal-700" href="/compare">View ({ids.length}/{MAX_COMPARISON_IDS})</Link>}
  </span>;
}

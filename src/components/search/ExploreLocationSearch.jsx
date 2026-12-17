"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

const keyOf = p => JSON.stringify([p.city,p.state,p.address||""]);
const label = p => [p.address,p.city,p.state].filter(Boolean).join(", ");
const storageKey = "nestme.explore.recent.v1";

// Store snapshots are strings so React can compare them without a new
// object on every render. Server rendering safely uses an empty snapshot.
const recentChanged = "nestme.explore.recent.changed";
const emptySnapshot = "[]";
let memorySnapshot = emptySnapshot;
let memoryOnly = false;

function getRecentSnapshot() {
  if (memoryOnly) return memorySnapshot;
  try {
    return window.localStorage.getItem(storageKey) || emptySnapshot;
  } catch {
    return memorySnapshot;
  }
}

const getServerRecentSnapshot = () => emptySnapshot;

function subscribeToRecent(notify) {
  const onStorage = (event) => {
    if (event.key === storageKey || event.key === null) notify();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(recentChanged, notify);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(recentChanged, notify);
  };
}

function readRecent(snapshot) {
  try {
    const saved = JSON.parse(snapshot);
    return Array.isArray(saved)
      ? saved.filter((p) => p && typeof p.city === "string" && p.bounds).slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

function saveRecent(locations) {
  memorySnapshot = JSON.stringify(locations);
  try {
    window.localStorage.setItem(storageKey, memorySnapshot);
    memoryOnly = false;
  } catch {
    memoryOnly = true;
  }
  window.dispatchEvent(new Event(recentChanged));
}

export default function ExploreLocationSearch({value,onChange,selected,onSelect,onRemove,onClear}) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const [response, setResponse] = useState(null);
  const [cursor, setCursor] = useState(null);

  const savedSnapshot = useSyncExternalStore(
    subscribeToRecent,
    getRecentSnapshot,
    getServerRecentSnapshot,
  );
  const recent = useMemo(() => readRecent(savedSnapshot), [savedSnapshot]);
  const query = value.trim();
  const requestKey = JSON.stringify([session, query]);
  const ready = response?.key === requestKey;
  const items = ready ? response.items : [];
  const error = ready ? response.error : "";
  const loading = open && !ready;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/properties/locations?q=${encodeURIComponent(query)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Search unavailable");
        if (!controller.signal.aborted) {
          setResponse({
            key: requestKey,
            items: Array.isArray(data.locations) ? data.locations : [],
            error: "",
          });
        }
      } catch (error) {
        if (!controller.signal.aborted && error.name !== "AbortError") {
          setResponse({
            key: requestKey,
            items: [],
            error: error.message || "Search unavailable",
          });
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, requestKey]);

  const options = [...(query ? [] : recent), ...items].filter(
    (p, i, all) =>
      !selected.some((s) => keyOf(s) === keyOf(p)) &&
      all.findIndex((s) => keyOf(s) === keyOf(p)) === i,
  );
  const active = cursor?.requestKey === requestKey
    ? options.findIndex((p) => keyOf(p) === cursor.locationKey)
    : -1;

  function openDropdown() {
    if (!open) {
      setSession((old) => old + 1);
      setCursor(null);
      setOpen(true);
    }
  }

  function closeDropdown() {
    setOpen(false);
    setCursor(null);
  }

  function choose(p) {
    if (selected.length >= 8) return;
    onSelect(p);
    onChange("");
    closeDropdown();
    saveRecent([p, ...recent.filter((s) => keyOf(s) !== keyOf(p))].slice(0, 5));
  }

  function onInputKeyDown(event) {
    if (event.key === "Escape") {
      closeDropdown();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openDropdown();
        return;
      }
      if (!options.length) return;
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const next = active < 0
        ? (direction === 1 ? 0 : options.length - 1)
        : (active + direction + options.length) % options.length;
      setCursor({ requestKey, locationKey: keyOf(options[next]) });
      return;
    }
    if (event.key === "Enter") {
      if (open && active >= 0 && options[active]) {
        event.preventDefault();
        choose(options[active]);
      } else {
        closeDropdown();
      }
    }
  }
  return <div className="relative flex-1 min-w-[220px]" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))closeDropdown();}}>
    <div className="flex flex-wrap items-center gap-1.5 min-h-10 rounded-xl border border-slate-200 bg-white p-1.5">
      {selected.map(p=><button type="button" key={keyOf(p)} onClick={()=>onRemove(p)} className="max-w-full truncate rounded-lg bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800" title={label(p)} aria-label={`Remove ${label(p)}`}>{p.address||p.city} ×</button>)}
      <input className="min-w-[130px] flex-1 bg-transparent px-1.5 py-1 text-sm outline-none" role="combobox" aria-label="Search locality, city or project" aria-expanded={open} aria-controls="nestme-location-options" aria-autocomplete="list" aria-activedescendant={open&&active>=0&&options[active]?`nestme-location-${active}`:undefined} placeholder={selected.length?"Add another location":"Locality, city or project"} value={value} maxLength={100} onFocus={openDropdown} onChange={e=>{onChange(e.target.value);setCursor(null);if(open)setSession(old=>old+1);else openDropdown();}} onKeyDown={onInputKeyDown}/>
      {(selected.length>0||value)&&<button type="button" className="px-2 text-xs text-slate-500" onClick={()=>{onClear();onChange("");closeDropdown();}}>Clear</button>}
    </div>
    {open&&<div className="absolute z-[700] top-full mt-1 w-full min-w-[220px] max-w-[90vw] rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
      <p className="px-2 py-1 text-xs font-semibold text-slate-500">{value.trim()?"Matching locations":"Recent & popular listing locations"}</p>
      <div id="nestme-location-options" role="listbox" className="max-h-64 overflow-y-auto">
      {options.map((p,i)=><button type="button" role="option" id={`nestme-location-${i}`} aria-selected={active===i} key={keyOf(p)} disabled={selected.length>=8} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(p)} className={`block w-full rounded-lg px-2 py-2 text-left ${active===i?"bg-teal-50":"hover:bg-slate-50"} disabled:opacity-50`}>
        <span className="block break-words text-sm font-semibold">{p.address||p.city}</span>
        <span className="block text-xs text-slate-500 break-words">{[p.address?p.city:null,p.state].filter(Boolean).join(", ")} · {p.count} mapped listing{p.count===1?"":"s"}</span>
      </button>)}
      </div>
      {loading&&<p className="p-2 text-xs text-slate-500">Searching locations…</p>}
      {error&&<p className="p-2 text-xs text-red-700">{error}</p>}
      {!loading&&!error&&!options.length&&<p className="p-2 text-xs text-slate-500">No matching locations. You can still enter a city, locality or project and search.</p>}
      {selected.length>=8&&<p className="p-2 text-xs text-slate-500">Maximum 8 selected locations.</p>}
      <p className="border-t px-2 pt-2 text-[11px] text-slate-500">Suggestions are based on NestMe&apos;s available mapped listings.</p>
    </div>}
  </div>;
}

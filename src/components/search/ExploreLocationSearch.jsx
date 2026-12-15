"use client";
import {useEffect,useState} from "react";

const keyOf = p => JSON.stringify([p.city,p.state,p.address||""]);
const label = p => [p.address,p.city,p.state].filter(Boolean).join(", ");
const storageKey = "nestme.explore.recent.v1";

export default function ExploreLocationSearch({value,onChange,selected,onSelect,onRemove,onClear}) {
  const [open,setOpen]=useState(false),[items,setItems]=useState([]),[recent,setRecent]=useState([]);
  const [loading,setLoading]=useState(false),[error,setError]=useState(""),[active,setActive]=useState(-1);
  useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(storageKey)||"[]");if(Array.isArray(saved))setRecent(saved.filter(p=>p&&typeof p.city==="string"&&p.bounds).slice(0,5));}catch{}},[]);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();
    setItems([]);setActive(-1);setError("");setLoading(true);
    const timer=setTimeout(async()=>{
      try{
        const r=await fetch(`/api/properties/locations?q=${encodeURIComponent(value.trim())}`,{signal:controller.signal,cache:"no-store"});
        const data=await r.json();
        if(!r.ok)throw new Error(data.message||"Search unavailable");
        if(!controller.signal.aborted)setItems(data.locations||[]);
      }catch(e){if(!controller.signal.aborted)setError(e.message);}
      finally{if(!controller.signal.aborted)setLoading(false);}
    },250);
    return()=>{clearTimeout(timer);controller.abort();};
  },[open,value]);
  const options=[...(value.trim()?[]:recent),...items].filter((p,i,all)=>!selected.some(s=>keyOf(s)===keyOf(p))&&all.findIndex(s=>keyOf(s)===keyOf(p))===i);
  function choose(p){
    if(selected.length>=8)return;
    onSelect(p);onChange("");setOpen(false);setActive(-1);
    const next=[p,...recent.filter(s=>keyOf(s)!==keyOf(p))].slice(0,5);
    setRecent(next);try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{}
  }
  return <div className="relative flex-1 min-w-[220px]" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}>
    <div className="flex flex-wrap items-center gap-1.5 min-h-10 rounded-xl border border-slate-200 bg-white p-1.5">
      {selected.map(p=><button type="button" key={keyOf(p)} onClick={()=>onRemove(p)} className="max-w-full truncate rounded-lg bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800" title={label(p)} aria-label={`Remove ${label(p)}`}>{p.address||p.city} ×</button>)}
      <input className="min-w-[130px] flex-1 bg-transparent px-1.5 py-1 text-sm outline-none" role="combobox" aria-label="Search locality, city or project" aria-expanded={open} aria-controls="nestme-location-options" aria-autocomplete="list" aria-activedescendant={open&&active>=0&&options[active]?`nestme-location-${active}`:undefined} placeholder={selected.length?"Add another location":"Locality, city or project"} value={value} maxLength={100} onFocus={()=>setOpen(true)} onChange={e=>{onChange(e.target.value);setOpen(true);}} onKeyDown={e=>{
        if(e.key==="Escape"){setOpen(false);return;}
        if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setOpen(true);setActive(i=>options.length?(i<0?(e.key==="ArrowDown"?0:options.length-1):((i+(e.key==="ArrowDown"?1:-1)+options.length)%options.length)):-1);}
        if(e.key==="Enter"&&open&&active>=0&&options[active]){e.preventDefault();choose(options[active]);}
        else if(e.key==="Enter")setOpen(false);
      }}/>
      {(selected.length>0||value)&&<button type="button" className="px-2 text-xs text-slate-500" onClick={()=>{onClear();onChange("");setOpen(false);}}>Clear</button>}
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
      {!loading&&!error&&!options.length&&<p className="p-2 text-xs text-slate-500">No matching locations. You can still search project names using Apply filters.</p>}
      {selected.length>=8&&<p className="p-2 text-xs text-slate-500">Maximum 8 selected locations.</p>}
      <p className="border-t px-2 pt-2 text-[11px] text-slate-500">Suggestions are based on NestMe's available mapped listings.</p>
    </div>}
  </div>;
}

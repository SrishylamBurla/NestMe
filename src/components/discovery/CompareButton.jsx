"use client";
import {useState,useEffect} from "react";
import Link from "next/link";
const key="nestme.compare.v1";
export function readCompare(){try{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v.filter(x=>typeof x==="string"&&/^[a-f0-9]{24}$/i.test(x)).slice(0,4):[]}catch{return []}}
export function saveCompare(ids){localStorage.setItem(key,JSON.stringify(ids));window.dispatchEvent(new Event("nestme-compare"));}
export default function CompareButton({id}){
 const [ids,setIds]=useState([]);
 useEffect(()=>{const load=()=>setIds(readCompare());load();window.addEventListener("nestme-compare",load);window.addEventListener("storage",load);return()=>{window.removeEventListener("nestme-compare",load);window.removeEventListener("storage",load)}},[]);
 const selected=ids.includes(id);
 return <span className="inline-flex flex-wrap items-center gap-2"><button type="button" aria-pressed={selected} disabled={!selected&&ids.length>=4} onClick={()=>saveCompare(selected?ids.filter(x=>x!==id):[...ids,id])} className="rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-semibold text-teal-800 disabled:opacity-50">{selected?"✓ Comparing":ids.length>=4?"Compare full":"+ Compare"}</button>{ids.length>0&&<Link className="text-xs font-semibold text-teal-700" href="/compare">View ({ids.length}/4)</Link>}</span>
}

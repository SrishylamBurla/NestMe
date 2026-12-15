"use client";
import {useEffect,useState} from "react";
import {useParams} from "next/navigation";
import {Shell,api,ErrorText,MiniProperty} from "@/components/discovery/DiscoveryUI";
export default function Shared(){
 const {token}=useParams(),[data,setData]=useState(null),[error,setError]=useState("");
 useEffect(()=>{let live=true;api("/api/shortlists/shared/"+encodeURIComponent(token)).then(d=>{if(live)setData(d)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[token]);
 return <Shell title={data?.name||"Shared property shortlist"} subtitle="Read-only collection · only currently available listings are shown."><ErrorText error={error}/>{data?data.properties.length?data.properties.map(p=><MiniProperty key={p._id} property={p}/>):<p>No available listings.</p>:!error&&<p>Loading…</p>}</Shell>
}

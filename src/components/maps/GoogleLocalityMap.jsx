"use client";
import { useEffect, useMemo, useState } from "react";
import { GoogleMap, InfoWindowF, OverlayView, OverlayViewF } from "@react-google-maps/api";
import Link from "next/link";
import GoogleMapGate, { googleBaseOptions, mapContainerStyle, pinOffset } from "./GoogleMapGate";

const opts = { ...googleBaseOptions, scrollwheel: false, clickableIcons: false };
const price = n => Number.isFinite(n) ? n.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }) : "Confirm asking price";
function Canvas({ properties }) {
  const [map,setMap]=useState(null);
  const [active,setActive]=useState(null);
  const groups=useMemo(()=>{
    const result=new Map();
    for(const p of properties){
      const {lat,lng}=p.location;
      if(!Number.isFinite(lat)||!Number.isFinite(lng))continue;
      const key=JSON.stringify([lat,lng]);
      if(!result.has(key))result.set(key,{key,position:{lat,lng},items:[]});
      result.get(key).items.push(p);
    }
    return [...result.values()];
  },[properties]);
  useEffect(()=>{
    if(!map||!groups.length)return;
    if(groups.length===1){map.setCenter(groups[0].position);map.setZoom(15);return;}
    const bounds=new window.google.maps.LatLngBounds();
    groups.forEach(g=>bounds.extend(g.position));
    const listener=window.google.maps.event.addListenerOnce(map,"idle",()=>{if(map.getZoom()>15)map.setZoom(15);});
    map.fitBounds(bounds,28);
    return()=>listener.remove();
  },[map,groups]);
  if(!groups.length)return null;
  const selected=groups.find(g=>g.key===active);
  return <GoogleMap mapContainerStyle={mapContainerStyle} center={groups[0].position} zoom={13} options={opts} onLoad={setMap} onClick={()=>setActive(null)}>
    {groups.map(g=><OverlayViewF key={g.key} position={g.position} mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET} getPixelPositionOffset={pinOffset}>
      <button type="button" onClick={e=>{e.stopPropagation();setActive(g.key);}} aria-label={`${g.items.length} properties at this location`} className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-teal-700 text-[10px] font-bold text-white shadow-md">{g.items.length>1?g.items.length:"•"}</button>
    </OverlayViewF>)}
    {selected&&<InfoWindowF position={selected.position} onCloseClick={()=>setActive(null)}>
      <div className="max-h-52 min-w-36 overflow-y-auto">{selected.items.length>1&&<strong>{selected.items.length} listings at this location</strong>}{selected.items.map(p=><div key={p._id} className="border-b border-slate-200 py-2 last:border-0"><Link className="font-semibold text-teal-800" href={`/properties/${p._id}`}>{p.title||"View property"}</Link><p className="text-sm">{price(p.askingPrice)}</p></div>)}</div>
    </InfoWindowF>}
  </GoogleMap>;
}
export default function GoogleLocalityMap(props){return <GoogleMapGate><Canvas {...props}/></GoogleMapGate>;}

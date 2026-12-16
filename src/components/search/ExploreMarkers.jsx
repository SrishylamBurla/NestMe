"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import Link from "next/link";
import {groupProjectedPoints} from "@/lib/exploreClusters";

const priceIcon=(label,selected,cluster=false)=>L.divIcon({
  className:"",
  html:`<span style="display:inline-flex;align-items:center;justify-content:center;min-width:${cluster?40:58}px;height:32px;white-space:nowrap;border-radius:20px;padding:0 9px;font-weight:700;font-size:12px;color:white;background:${selected?"#14283e":"#067476"};box-shadow:0 2px 6px #0004;border:2px solid white">${label}</span>`,
  iconSize:[cluster?48:80,32],iconAnchor:[cluster?24:40,16],
});
export default function ExploreMarkers({properties,selected,onSelect,price}){
  const map=useMap();
  // Pixel projection depends on the map's current zoom, not pan or resize.
  // Read the Leaflet zoom through a subscription so clusters stay current
  // even if the first fitBounds happens before the subscription is mounted.
  const subscribe = useCallback((notify) => {
    map.on("zoomend", notify);
    return () => map.off("zoomend", notify);
  }, [map]);
  const getZoom = useCallback(() => map.getZoom(), [map]);
  const zoom = useSyncExternalStore(subscribe, getZoom, getZoom);
  const groups = useMemo(() => {
    const points = properties
      .filter((p) => Number.isFinite(p.location?.lat) && Number.isFinite(p.location?.lng))
      .map((p) => {
        const {x,y} = map.project([p.location.lat,p.location.lng],zoom);
        return {p,x,y};
      });
    return groupProjectedPoints(points);
  }, [properties, map, zoom]);
  return groups.map(group=>{
    const items=group.map(x=>x.p),p=items[0];
    if(items.length===1)return <Marker key={p._id} position={[p.location.lat,p.location.lng]} icon={priceIcon(price(p),selected===p._id)} zIndexOffset={selected===p._id?1000:0} eventHandlers={{click:()=>onSelect(p,true)}}><Popup><strong>{p.title}</strong><p>{price(p)}</p><Link href={`/properties/${p._id}`}>View property</Link></Popup></Marker>;
    const position=[items.reduce((sum,p)=>sum+p.location.lat,0)/items.length,items.reduce((sum,p)=>sum+p.location.lng,0)/items.length];
    const bounds=L.latLngBounds(items.map(p=>[p.location.lat,p.location.lng]));
    const canZoom=zoom<17 && !bounds.getNorthEast().equals(bounds.getSouthWest());
    return <Marker key={`cluster-${items.map(p=>p._id).join("-")}`} position={position} icon={priceIcon(String(items.length),items.some(p=>p._id===selected),true)} eventHandlers={{click:e=>{
      if(canZoom){e.target.closePopup();map.setView(bounds.getCenter(),Math.min(17,Math.max(map.getZoom()+2,map.getBoundsZoom(bounds,false,[150,150]))));}
    }}}>
      {!canZoom&&<Popup><div className="max-h-48 overflow-y-auto"><strong>{items.length} properties nearby</strong>{items.map(p=><div key={p._id} className="border-t py-2"><Link href={`/properties/${p._id}`}>{p.title} · {price(p)}</Link><button type="button" onClick={()=>onSelect(p,true)} className="block text-xs text-teal-700">Highlight listing</button></div>)}</div></Popup>}
    </Marker>;
  });
}

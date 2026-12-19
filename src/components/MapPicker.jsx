"use client";
import { MapContainer, Marker, useMap, useMapEvents } from "react-leaflet";
import { useEffect, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { isValidLocation } from "@/lib/propertyValidation";
import { mapProvider } from "@/lib/mapProvider";
import AuthorizedTileLayer from "@/components/maps/AuthorizedTileLayer";
import GooglePropertyPicker from "@/components/maps/GooglePropertyPicker";
import MapUnavailable from "@/components/maps/MapUnavailable";
import CoordinateEntry from "@/components/maps/CoordinateEntry";
const icon = L.divIcon({className:"", html:'<div style="background:#067476;border:3px solid white;width:22px;height:22px;border-radius:50%;box-shadow:0 2px 8px #0006"></div>',iconSize:[22,22],iconAnchor:[11,11]});
function Controls({position,onSelect,fly}) {
  const map=useMap();
  const lat=position?.lat,lng=position?.lng;
  useMapEvents({click:e=>onSelect({lat:e.latlng.lat,lng:e.latlng.lng})});
  useEffect(()=>{if(fly) map.setView([fly.lat,fly.lng],16);},[fly,map]);
  useEffect(()=>{if(Number.isFinite(lat)&&Number.isFinite(lng)&&!map.getBounds().contains([lat,lng]))map.setView([lat,lng],16);},[lat,lng,map]);
  return position ? <Marker icon={icon} position={[position.lat,position.lng]} draggable eventHandlers={{dragend:e=>{const p=e.target.getLatLng();onSelect({lat:p.lat,lng:p.lng});}}}/> : null;
}
function LeafletPicker({onSelect,initialPosition}) {
  const [fly,setFly]=useState(null);
  const [error,setError]=useState("");
  const [tileError,setTileError]=useState("");
  const position=isValidLocation(initialPosition)?{lat:Number(initialPosition.lat),lng:Number(initialPosition.lng)}:null;
  function locate(){
    if(!navigator.geolocation){setError("Location is unavailable.");return;}
    navigator.geolocation.getCurrentPosition(p=>{const point={lat:p.coords.latitude,lng:p.coords.longitude};setFly(point);setError("");},()=>setError("Location permission unavailable. Select the property on the map."),{timeout:10000});
  }
  return <div className="space-y-2 min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-slate-600">Click the exact property location or drag the pin.</p><button type="button" onClick={locate} className="rounded-xl border px-3 py-2 text-sm font-semibold">Find my location</button></div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="relative z-0 overflow-hidden rounded-2xl border border-slate-200">
      {tileError?<MapUnavailable message={tileError} onRetry={()=>setTileError("")}/>:<MapContainer center={position?[position.lat,position.lng]:[17.385,78.4867]} zoom={position?15:12} className="h-[320px] sm:h-[380px] w-full" scrollWheelZoom={false}>
        <AuthorizedTileLayer onError={setTileError}/>
        <Controls position={position} onSelect={onSelect} fly={fly}/>
      </MapContainer>}
    </div>
    <CoordinateEntry key={position?`${position.lat},${position.lng}`:"empty"} position={position} onSelect={onSelect}/>
    <p className={position?"text-xs text-teal-700":"text-xs text-amber-700"}>{position?`${position.lat.toFixed(6)}, ${position.lng.toFixed(6)}`:"No location selected. The initial map center is not a saved location."}</p>
  </div>;
}

export default function MapPicker(props) {
  if(mapProvider.error||mapProvider.provider==="google")return <GooglePropertyPicker {...props}/>;
  return <LeafletPicker {...props}/>;
}

"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { GoogleMap, OverlayView, OverlayViewF } from "@react-google-maps/api";
import { isValidLocation } from "@/lib/propertyValidation";
import GoogleMapGate, { GOOGLE_MAP_ID, googleBaseOptions, mapContainerStyle, pinOffset } from "./GoogleMapGate";
import CoordinateEntry from "./CoordinateEntry";

const defaultCenter={lat:17.385,lng:78.4867};
const options={...googleBaseOptions,scrollwheel:false,clickableIcons:false};
function Canvas({position,onSelect}){
  const [map,setMap]=useState(null);
  const [error,setError]=useState("");
  const selectRef=useRef(onSelect);
  useEffect(()=>{selectRef.current=onSelect;},[onSelect]);
  const [initial]=useState(()=>position||defaultCenter);
  const [initialZoom]=useState(()=>position?15:12);
  const marker=useRef(null);
  // Google Advanced Markers require a real Map ID. When not provided, map
  // clicks still select the exact coordinates and display a custom pin.
  useEffect(()=>{
    if(!map||!GOOGLE_MAP_ID)return;
    const AdvancedMarker=window.google.maps.marker?.AdvancedMarkerElement;
    if(!AdvancedMarker)return;
    const m=new AdvancedMarker({map,position:initial,gmpDraggable:true,title:"Property location"});
    marker.current=m;
    const listener=m.addListener("dragend",event=>{
      const p=event?.latLng;
      if(p)selectRef.current({lat:p.lat(),lng:p.lng()});
    });
    return()=>{listener.remove();m.map=null;marker.current=null;};
  },[map,initial]);
  useEffect(()=>{
    if(marker.current){if(position)marker.current.position=position;marker.current.map=position?map:null;}
  },[position,map]);
  const load=useCallback(m=>setMap(m),[]);
  function locate(){
    if(!navigator.geolocation){setError("Location is unavailable.");return;}
    navigator.geolocation.getCurrentPosition(p=>{map?.setCenter({lat:p.coords.latitude,lng:p.coords.longitude});map?.setZoom(16);setError("");},
    ()=>setError("Location permission unavailable. Select the property on the map."),{timeout:10000});
  }
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-slate-600">{GOOGLE_MAP_ID?"Click the exact property location or drag the pin.":"Click the exact property location to set the pin."}</p><button type="button" onClick={locate} className="rounded-xl border px-3 py-2 text-sm font-semibold">Find my location</button></div>
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="h-[320px] sm:h-[380px] w-full overflow-hidden rounded-2xl border border-slate-200">
      <GoogleMap mapContainerStyle={mapContainerStyle} options={options} center={initial} zoom={initialZoom} onLoad={load} onClick={e=>{if(e.latLng)onSelect({lat:e.latLng.lat(),lng:e.latLng.lng()});}}>
        {position&&!GOOGLE_MAP_ID&&<OverlayViewF position={position} mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET} getPixelPositionOffset={pinOffset}><div aria-label="Selected property location" className="h-6 w-6 rounded-full border-[3px] border-white bg-teal-700 shadow-md"/></OverlayViewF>}
      </GoogleMap>
    </div>
  </div>;
}
export default function GooglePropertyPicker({initialPosition,onSelect}){
  const position=isValidLocation(initialPosition)?{lat:Number(initialPosition.lat),lng:Number(initialPosition.lng)}:null;
  return <div className="min-w-0 space-y-2">
    <GoogleMapGate><Canvas position={position} onSelect={onSelect}/></GoogleMapGate>
    <CoordinateEntry key={position?`${position.lat},${position.lng}`:"empty"} position={position} onSelect={onSelect}/>
    <p className={position?"text-xs text-teal-700":"text-xs text-amber-700"}>{position?`${position.lat.toFixed(6)}, ${position.lng.toFixed(6)}`:"No location selected. The initial map center is not a saved location."}</p>
  </div>;
}

"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { GoogleMap, InfoWindowF, OverlayView, OverlayViewF, PolygonF, PolylineF } from "@react-google-maps/api";
import { groupProjectedPoints } from "@/lib/exploreClusters";
import { explorerPrice } from "@/lib/unifiedExplore";
import { googleBoundsToCriteria, polygonBounds, projectMapPoint } from "@/lib/googleMapGeometry";
import styles from "@/components/search/unifiedExplorer.module.css";
import GoogleMapGate, { googleBaseOptions, mapContainerStyle, pinOffset } from "./GoogleMapGate";

const country = { lat: 22.5, lng: 79 };
const opts = { ...googleBaseOptions, zoomControl: true, clickableIcons: false };
const shapeStyle = { strokeColor: "#067476", strokeWeight: 2, strokeOpacity: 1, fillColor: "#067476", fillOpacity: 0.13, clickable: false };
const popupOptions = { disableAutoPan: true };
const centerOf = items => ({ lat: items.reduce((n,p)=>n+p.location.lat,0)/items.length, lng: items.reduce((n,p)=>n+p.location.lng,0)/items.length });
function constrainFit(map, properties, bounds) {
  if (bounds) { map.fitBounds(bounds, 30); return; }
  if (!properties.length) { map.setCenter(country); map.setZoom(5); return; }
  const box = new window.google.maps.LatLngBounds();
  for (const p of properties) box.extend(p.location);
  if (box.getNorthEast().equals(box.getSouthWest())) { map.setCenter(box.getCenter()); map.setZoom(14); }
  else {
    const listener = window.google.maps.event.addListenerOnce(map, "idle", () => { if (map.getZoom()>14) map.setZoom(14); });
    map.fitBounds(box, 45);
    return () => listener.remove();
  }
}
function ExploreCanvas({ properties, bounds, polygon, selected, onSelect, onArea, onClearArea }) {
  const [map,setMap]=useState(null);
  const [zoom,setZoom]=useState(5);
  const [drawing,setDrawing]=useState(false);
  const [points,setPoints]=useState([]);
  const [message,setMessage]=useState("");
  const [popup,setPopup]=useState(null);
  const ref=useRef(null);
  const load=useCallback(m=>{ref.current=m;setMap(m);setZoom(m.getZoom()||5);},[]);
  const unload=useCallback(()=>{ref.current=null;},[]);
  // Initialize the viewport only when the selected search or page changes,
  // not when a user pans, zooms, or highlights a listing.
  useEffect(()=>{if (map) return constrainFit(map, properties, bounds);},[map,properties,bounds]);
  useEffect(()=>{
    if(!map)return;
    const property=properties.find(p=>p._id===selected);
    if(property && !map.getBounds()?.contains(property.location))map.panTo(property.location);
  },[map,properties,selected]);
  useEffect(()=>{
    if(!map||typeof ResizeObserver==="undefined")return;
    const observer=new ResizeObserver(()=>window.google.maps.event.trigger(map,"resize"));
    observer.observe(map.getDiv());return()=>observer.disconnect();
  },[map]);
  const onZoom=useCallback(()=>{const n=ref.current?.getZoom();if(Number.isFinite(n))setZoom(n);},[]);
  const groups=useMemo(()=>groupProjectedPoints(properties.map(p=>({p,...projectMapPoint(p.location,zoom)}))).map(g=>g.map(v=>v.p)),[properties,zoom]);
  const path=(drawing?points:polygon).map(([lat,lng])=>({lat,lng}));
  function searchArea(){try{onArea(googleBoundsToCriteria(ref.current?.getBounds()),[]);setMessage("");}catch(e){setMessage(e.message);}}
  function finish(){try{onArea(polygonBounds(points),points);setDrawing(false);setMessage("");}catch(e){setMessage(e.message);}}
  function locate(){
    if(!navigator.geolocation){setMessage("Location is unavailable in this browser.");return;}
    navigator.geolocation.getCurrentPosition(p=>{ref.current?.setCenter({lat:p.coords.latitude,lng:p.coords.longitude});ref.current?.setZoom(13);setMessage("Map moved to your location. Choose Search this area to filter results.");},
      ()=>setMessage("Unable to access your location. You can move the map manually."),{timeout:10000});
  }
  function choose(items){
    if(items.length===1){onSelect(items[0],true);setPopup(items);return;}
    const sameLocation=items.every(p=>p.location.lat===items[0].location.lat&&p.location.lng===items[0].location.lng);
    if(!sameLocation&&zoom<17){ref.current?.panTo(centerOf(items));ref.current?.setZoom(Math.min(17,zoom+2));setPopup(null);}
    else setPopup(items);
  }
  return <div className="relative h-full w-full">
    <GoogleMap mapContainerStyle={mapContainerStyle} center={country} zoom={5} options={opts} onLoad={load} onUnmount={unload} onZoomChanged={onZoom} onClick={event=>{
      if(drawing&&event.latLng)setPoints(old=>old.length<60?[...old,[event.latLng.lat(),event.latLng.lng()]]:old);
      else setPopup(null);
    }}>
      {path.length>=3?<PolygonF paths={path} options={shapeStyle}/>:path.length===2?<PolylineF path={path} options={shapeStyle}/>:null}
      {!drawing&&groups.map(items=>{
        const active=items.some(p=>p._id===selected);
        return <OverlayViewF key={items.map(p=>p._id).join("-")} position={centerOf(items)} mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET} getPixelPositionOffset={pinOffset} zIndex={active?1000:1}>
          <button type="button" aria-label={items.length===1?items[0].title:`${items.length} nearby properties`} onClick={e=>{e.stopPropagation();choose(items);}} className={`whitespace-nowrap rounded-full border-2 border-white px-3 py-1.5 text-xs font-bold text-white shadow-md ${active?"bg-slate-900":"bg-teal-700"}`}>{items.length===1?explorerPrice(items[0]):items.length}</button>
        </OverlayViewF>;
      })}
      {!drawing&&popup&&<InfoWindowF position={centerOf(popup)} options={popupOptions} onCloseClick={()=>setPopup(null)}>
        <div className="max-h-48 min-w-36 overflow-auto space-y-2 text-slate-900">
          {popup.length>1&&<strong>{popup.length} nearby properties</strong>}
          {popup.map(p=><div key={p._id} className="border-b py-1 last:border-0"><Link className="font-semibold text-teal-800" href={`/properties/${p._id}`}>{p.title}</Link><p>{explorerPrice(p)}</p>{popup.length>1&&<button className="text-xs font-semibold text-teal-700" onClick={()=>onSelect(p,true)}>Highlight listing</button>}</div>)}
        </div>
      </InfoWindowF>}
    </GoogleMap>
    <div className={styles.mapControls}>
      {!drawing?<><button type="button" className={styles.mapSearch} onClick={searchArea}>Search this area</button><button type="button" onClick={locate}>My location</button><button type="button" onClick={()=>{setPopup(null);setPoints([]);setDrawing(true);setMessage("Tap the map to place at least three boundary points.");}}>Draw area</button>{bounds&&<button type="button" onClick={onClearArea}>Clear area</button>}</>:<>
      <button type="button" className={styles.mapSearch} onClick={finish}>Finish ({points.length})</button><button type="button" onClick={()=>{setDrawing(false);setPoints([]);setMessage("");}}>Cancel drawing</button></>}
    </div>
    {(message||(!properties.length&&!drawing))&&<div className={styles.mapMessage} role="status" style={{bottom:38,right:68}}>{message||"No saved map locations on this results page. All matching listings remain available in List view."}</div>}
  </div>;
}
export default function GoogleExploreMap(props) {
  return <div className={styles.mapFrame}><GoogleMapGate><ExploreCanvas {...props}/></GoogleMapGate></div>;
}

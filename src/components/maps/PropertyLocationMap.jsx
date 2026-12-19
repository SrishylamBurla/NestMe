"use client";

import { useState } from "react";
import { MapContainer, CircleMarker, Popup } from "react-leaflet";
import { GoogleMap, OverlayView, OverlayViewF } from "@react-google-maps/api";
import "leaflet/dist/leaflet.css";
import { mapProvider } from "@/lib/mapProvider";
import AuthorizedTileLayer from "./AuthorizedTileLayer";
import MapUnavailable from "./MapUnavailable";
import GoogleMapGate, { googleBaseOptions, mapContainerStyle, pinOffset } from "./GoogleMapGate";

const googleOptions = { ...googleBaseOptions, scrollwheel: false, clickableIcons: false };

function LeafletLocation({ position }) {
  const [error, setError] = useState("");
  if (error) return <MapUnavailable message={error} onRetry={()=>setError("")}/>;
  return <MapContainer center={[position.lat, position.lng]} zoom={16} minZoom={3} className="h-full w-full" scrollWheelZoom={false}>
    <AuthorizedTileLayer onError={setError}/>
    <CircleMarker center={[position.lat, position.lng]} radius={10} pathOptions={{color:"#fff",weight:3,fillColor:"#067476",fillOpacity:1}}>
      <Popup>Property location</Popup>
    </CircleMarker>
  </MapContainer>;
}
export default function PropertyLocationMap({ position }) {
  if (mapProvider.error) return <MapUnavailable message={mapProvider.error}/>;
  if (mapProvider.provider === "google") return <GoogleMapGate>
    <GoogleMap mapContainerStyle={mapContainerStyle} center={position} zoom={16} options={googleOptions}>
      <OverlayViewF position={position} mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET} getPixelPositionOffset={pinOffset}><div role="img" aria-label="Property location" className="h-6 w-6 rounded-full border-[3px] border-white bg-teal-700 shadow-md"/></OverlayViewF>
    </GoogleMap>
  </GoogleMapGate>;
  return <LeafletLocation position={position}/>;
}

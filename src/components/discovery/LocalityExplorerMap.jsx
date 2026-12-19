"use client";

import { useEffect, useMemo, useState } from "react";
import { MapContainer, CircleMarker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import Link from "next/link";
import "leaflet/dist/leaflet.css";
import { mapProvider } from "@/lib/mapProvider";
import AuthorizedTileLayer from "@/components/maps/AuthorizedTileLayer";
import GoogleLocalityMap from "@/components/maps/GoogleLocalityMap";
import MapUnavailable from "@/components/maps/MapUnavailable";

function FitPoints({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) {
      map.setView(points[0], 15);
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [28, 28], maxZoom: 15 });
    }
  }, [map, points]);
  return null;
}

const price = (n) => Number.isFinite(n) ? n.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }) : "Confirm asking price";

function LeafletLocalityMap({ properties }) {
  const [tileError,setTileError]=useState("");
  const groups = useMemo(() => {
    const grouped = new Map();
    for (const p of properties) {
      const { lat, lng } = p.location;
      const key = JSON.stringify([lat, lng]);
      if (!grouped.has(key)) grouped.set(key, { key, point: [lat, lng], items: [] });
      grouped.get(key).items.push(p);
    }
    return Array.from(grouped.values());
  }, [properties]);
  const points = useMemo(() => groups.map((group) => group.point), [groups]);
  if (!points.length) return null;
  if(tileError)return <MapUnavailable message={tileError} onRetry={()=>setTileError("")}/>;

  return (
    <MapContainer center={points[0]} zoom={13} className="h-full w-full" scrollWheelZoom={false} minZoom={3}>
      <AuthorizedTileLayer onError={setTileError}/>
      <FitPoints points={points} />
      {groups.map(({ key, point, items }) => (
        <CircleMarker key={key} center={point} radius={items.length > 1 ? 12 : 9} pathOptions={{ color: "#fff", weight: 2, fillColor: "#067476", fillOpacity: 0.95 }}>
          <Popup>
            <div className="max-h-52 min-w-36 overflow-y-auto">
              {items.length > 1 && <strong>{items.length} listings at this location</strong>}
              {items.map((property) => (
                <div key={property._id} className="border-b border-slate-200 py-2 last:border-0">
                  <Link className="font-semibold" href={`/properties/${property._id}`}>{property.title || "View property"}</Link>
                  <p className="!my-1 text-sm">{price(property.askingPrice)}</p>
                </div>
              ))}
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}

export default function LocalityExplorerMap(props) {
  if(mapProvider.error)return <MapUnavailable message={mapProvider.error}/>;
  return mapProvider.provider==="google"?<GoogleLocalityMap {...props}/>:<LeafletLocalityMap {...props}/>;
}

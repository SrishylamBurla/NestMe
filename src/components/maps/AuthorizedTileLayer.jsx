"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { mapProvider, rasterTileOptions } from "@/lib/mapProvider";

const OpenFreeMapLayer = dynamic(() => import("./OpenFreeMapLayer"), { ssr: false });

export default function AuthorizedTileLayer(props) {
  return mapProvider.provider === "openfreemap"
    ? <OpenFreeMapLayer {...props}/>
    : <AuthorizedRasterLayer {...props}/>;
}

function AuthorizedRasterLayer({ onError }) {
  const [failed, setFailed] = useState(false);
  const map = useMap();
  const options = useMemo(() => rasterTileOptions(mapProvider), []);
  useEffect(() => {
    if (mapProvider.provider !== "maptiler" || !options || failed) return;
    // MapTiler requires a visible logo on free development accounts.
    // Retain it for all account tiers; textual attribution is separate.
    const control = L.control({ position: "bottomleft" });
    control.onAdd = () => {
      const link = document.createElement("a");
      link.href = "https://www.maptiler.com/";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.style.cssText = "display:block;padding:3px 5px;background:rgba(255,255,255,.9);border-radius:4px";
      const logo = document.createElement("img");
      logo.src = "https://api.maptiler.com/resources/logo.svg";
      logo.alt = "MapTiler logo";
      logo.style.cssText = "width:86px;height:auto;display:block";
      logo.referrerPolicy = "strict-origin-when-cross-origin";
      link.appendChild(logo);
      L.DomEvent.disableClickPropagation(link);
      return link;
    };
    control.addTo(map);
    return () => control.remove();
  }, [map, options, failed]);
  const events = useMemo(() => ({ tileerror: () => {
    // Stop requests after a tile failure; do not automatically retry a block
    // or silently move traffic to another tile server.
    setFailed(true);
    onError?.("Map tiles failed to load. Check the provider configuration or use the list view.");
  } }), [onError]);
  if (!options || failed) return null;
  return <TileLayer {...options} eventHandlers={events}/>;
}

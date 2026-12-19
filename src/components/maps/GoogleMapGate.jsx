"use client";
import { useEffect, useState } from "react";
import { useJsApiLoader } from "@react-google-maps/api";
import { mapProvider } from "@/lib/mapProvider";
import MapUnavailable from "./MapUnavailable";

const libraries = ["marker"];
export const GOOGLE_MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID?.trim() || undefined;
export const mapContainerStyle = { width: "100%", height: "100%" };
export const googleBaseOptions = {
  minZoom: 3, maxZoom: 20, streetViewControl: false,
  mapTypeControl: false, fullscreenControl: false,
  gestureHandling: "cooperative",
  ...(GOOGLE_MAP_ID ? { mapId: GOOGLE_MAP_ID } : {}),
};
export const pinOffset = (width, height) => ({ x: -width / 2, y: -height / 2 });
function LoadedMap({ children }) {
  const [authFailed, setAuthFailed] = useState(false);
  useEffect(() => {
    const previous = window.gm_authFailure;
    const fail = () => { setAuthFailed(true); if (typeof previous === "function") previous(); };
    window.gm_authFailure = fail;
    return () => { if (window.gm_authFailure === fail) window.gm_authFailure = previous; };
  }, []);
  const { isLoaded, loadError } = useJsApiLoader({
    id: "nestme-google-maps", googleMapsApiKey: mapProvider.key,
    version: "quarterly", language: "en", region: "IN", libraries,
    authReferrerPolicy: "origin",
  });
  if (loadError || authFailed) return <MapUnavailable message="Google Maps could not load. Check your internet connection or the site's map API configuration. Property listings remain available." />;
  if (!isLoaded) return <div className="grid h-full min-h-48 place-items-center bg-slate-50 text-sm text-slate-600" role="status">Loading map…</div>;
  return children;
}
export default function GoogleMapGate({ children }) {
  if (mapProvider.error || mapProvider.provider !== "google") return <MapUnavailable message={mapProvider.error || "Google Maps is not configured."} />;
  return <LoadedMap>{children}</LoadedMap>;
}

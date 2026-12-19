"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { MapContainer, useMap, useMapEvents, Polygon, Polyline } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import ExploreMarkers from "./ExploreMarkers";
import { explorerPrice } from "@/lib/unifiedExplore";
import styles from "./unifiedExplorer.module.css";
import { mapProvider } from "@/lib/mapProvider";
import AuthorizedTileLayer from "@/components/maps/AuthorizedTileLayer";
import MapUnavailable from "@/components/maps/MapUnavailable";
import GoogleExploreMap from "@/components/maps/GoogleExploreMap";

const COUNTRY_CENTER = [22.5, 79];
function currentBounds(map) {
  const bounds = map.getBounds();
  const west = bounds.getWest(), east = bounds.getEast();
  const wrap = n => ((n + 180) % 360 + 360) % 360 - 180;
  return {
    north: Math.min(90, bounds.getNorth()),
    south: Math.max(-90, bounds.getSouth()),
    west: east - west >= 360 ? -180 : wrap(west),
    east: east - west >= 360 ? 180 : wrap(east),
  };
}

function MapBridge({ onReady, bounds, properties, selected, drawing, points, onPoint }) {
  const map = useMap();
  useMapEvents({
    click(event) {
      if (drawing) onPoint([event.latlng.lat, event.latlng.lng]);
    },
  });

  useEffect(() => {
    onReady(map);
    return () => onReady(null);
  }, [map, onReady]);

  useEffect(() => {
    const fit = () => {
      map.invalidateSize();
      if (bounds) {
        const east = bounds.east < bounds.west ? bounds.east + 360 : bounds.east;
        map.fitBounds([[bounds.south, bounds.west], [bounds.north, east]], { padding: [30,30], maxZoom: 15 });
      } else if (properties.length) {
        map.fitBounds(L.latLngBounds(properties.map(p => [p.location.lat,p.location.lng])), { padding:[45,45], maxZoom: 14 });
      } else map.setView(COUNTRY_CENTER, 5);
    };
    const frame = requestAnimationFrame(fit);
    return () => cancelAnimationFrame(frame);
  }, [map, bounds, properties]);

  useEffect(() => {
    const element = map.getContainer();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(element);
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    const property = properties.find(p => p._id === selected);
    if (!property) return;
    const frame = requestAnimationFrame(() => {
      if (!map.getBounds().contains([property.location.lat, property.location.lng])) {
        map.panTo([property.location.lat, property.location.lng]);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [map, properties, selected]);

  if (points.length >= 3) return <Polygon positions={points} pathOptions={{color:"#067476",fillOpacity:.13}} />;
  if (points.length === 2) return <Polyline positions={points} pathOptions={{color:"#067476"}} />;
  return null;
}

function LeafletExploreMap({ properties, bounds, polygon, selected, onSelect, onArea, onClearArea, onListView }) {
  const mapRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [points, setPoints] = useState([]);
  const [message, setMessage] = useState("");
  const [tileError, setTileError] = useState("");
  const onReady = useCallback(map => { mapRef.current = map; }, []);
  const onPoint = point => setPoints(old => old.length < 60 ? [...old, point] : old);
  const draw = () => {
    setPoints([]);
    setDrawing(true);
    setMessage("Tap the map to place at least three boundary points.");
  };
  function searchArea() {
    if (!mapRef.current) return;
    try {
      onArea(currentBounds(mapRef.current), []);
      setMessage("");
    } catch (error) { setMessage(error.message); }
  }
  function finish() {
    const unique = new Set(points.map(p => p.join(",")));
    if (unique.size < 3) { setMessage("Choose at least three different points."); return; }
    const area = Math.abs(points.reduce((sum, [y,x], i) => {
      const [nextY,nextX] = points[(i+1)%points.length];
      return sum + x*nextY - nextX*y;
    }, 0));
    if (area < 1e-10) { setMessage("Draw a boundary with a non-zero area."); return; }
    const lat = points.map(p=>p[0]), lng=points.map(p=>p[1]), padding=.00001;
    try {
      onArea({ north:Math.min(90,Math.max(...lat)+padding), south:Math.max(-90,Math.min(...lat)-padding), west:Math.max(-180,Math.min(...lng)-padding), east:Math.min(180,Math.max(...lng)+padding) }, points);
      setDrawing(false);
      setMessage("");
    } catch (error) { setMessage(error.message); }
  }
  function locate() {
    if (!navigator.geolocation) { setMessage("Location is unavailable in this browser."); return; }
    navigator.geolocation.getCurrentPosition(
      position => {
        mapRef.current?.setView([position.coords.latitude, position.coords.longitude], 13);
        setMessage("Map moved to your location. Choose Search this area to filter results.");
      },
      () => setMessage("Unable to access your location. You can move the map manually."),
      { timeout: 10000 },
    );
  }
  if (tileError) return <div className={styles.mapFrame}><MapUnavailable message={tileError} onRetry={()=>{setTileError("");setDrawing(false);setPoints([]);setMessage("");}} onListView={onListView}/></div>;
  return <div className={styles.mapFrame}>
    <MapContainer center={COUNTRY_CENTER} zoom={5} minZoom={3} maxBounds={[[-85,-180],[85,180]]} className={styles.leafletMap} worldCopyJump>
      <AuthorizedTileLayer onError={setTileError}/>
      <MapBridge onReady={onReady} bounds={bounds} properties={properties} selected={selected} drawing={drawing} points={drawing?points:polygon} onPoint={onPoint} />
      {!drawing && <ExploreMarkers properties={properties} selected={selected} onSelect={onSelect} price={explorerPrice} />}
    </MapContainer>
    <div className={styles.mapControls}>
      {!drawing ? <>
        <button type="button" className={styles.mapSearch} onClick={searchArea}>Search this area</button>
        <button type="button" onClick={locate}>My location</button>
        <button type="button" onClick={draw}>Draw area</button>
        {bounds&&<button type="button" onClick={onClearArea}>Clear area</button>}
      </> : <>
        <button type="button" className={styles.mapSearch} onClick={finish}>Finish ({points.length})</button>
        <button type="button" onClick={()=>{setDrawing(false);setPoints([]);setMessage("");}}>Cancel drawing</button>
      </>}
    </div>
    {(message || (!properties.length && !drawing)) && <div className={styles.mapMessage} role="status" style={{bottom:56}}>{message || "No saved map locations on this results page. All matching listings remain available in List view."}</div>}
  </div>;
}

export default function UnifiedExploreMap(props) {
  if (mapProvider.error) return <div className={styles.mapFrame}><MapUnavailable message={mapProvider.error} onListView={props.onListView}/></div>;
  return mapProvider.provider === "google" ? <GoogleExploreMap {...props}/> : <LeafletExploreMap {...props}/>;
}

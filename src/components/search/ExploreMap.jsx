"use client";
import { useState, useRef, useEffect, useCallback, useSyncExternalStore } from "react";
import { MapContainer, TileLayer, useMapEvents, useMap, Polygon } from "react-leaflet";
import L from "leaflet";
import Link from "next/link";
import Image from "next/image";
import "leaflet/dist/leaflet.css";
import ExploreLocationSearch from "./ExploreLocationSearch";
import ExploreMarkers from "./ExploreMarkers";
import SaveSearchButton from "./SaveSearchButton";
import CompareButton from "@/components/discovery/CompareButton";
import {normalizeSavedCriteria} from "@/lib/savedSearchCriteria";
import {localityBounds} from "@/lib/exploreLocalities";
const initial={north:17.7,south:17.1,east:78.8,west:78.1};
const empty={q:"",listingType:"",propertyType:"",beds:"",minPrice:"",maxPrice:"",sort:"latest"};
const btn="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100";
const input="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm";
const price=p=>p.priceValue>=10000000?`₹${Number((p.priceValue/10000000).toFixed(2))} Cr`:p.priceValue>=100000?`₹${Number((p.priceValue/100000).toFixed(2))} L`:`₹${Number(p.priceValue||0).toLocaleString("en-IN")}`;
const emptyResult = { properties: [], total: 0 };

function getMapBounds(map) {
  const b = map.getBounds();
  const w = b.getWest();
  const e = b.getEast();
  return {
    north: Math.min(90, b.getNorth()),
    south: Math.max(-90, b.getSouth()),
    west: e - w >= 360 ? -180 : ((w + 180) % 360 + 360) % 360 - 180,
    east: e - w >= 360 ? 180 : ((e + 180) % 360 + 360) % 360 - 180,
  };
}

function readSavedSearch(search) {
  const defaults = {
    bounds: initial,
    filters: empty,
    locations: [],
    polygon: [],
    hasSavedSearch: false,
    message: "",
  };

  const params = new URLSearchParams(search);
  if (!params.has("north")) return defaults;

  try {
    const criteria = normalizeSavedCriteria(Object.fromEntries(params));
    const bounds = Object.fromEntries(
      Object.keys(initial).map((key) => [key, Number(criteria[key])]),
    );
    if (!Object.values(bounds).every(Number.isFinite)) {
      throw new Error("Invalid map bounds");
    }
    const filters = { ...empty };
    for (const key of [...Object.keys(empty), "city", "furnishing"]) {
      if (criteria[key] !== undefined) filters[key] = criteria[key];
    }
    return {
      bounds,
      filters,
      locations: criteria.localities ? JSON.parse(criteria.localities) : [],
      polygon: criteria.polygon ? JSON.parse(criteria.polygon) : [],
      hasSavedSearch: true,
      message: "",
    };
  } catch (error) {
    return {
      ...defaults,
      message: "Saved search could not be restored. " + error.message,
    };
  }
}

// Use a hydration-safe snapshot rather than setting restored state in an effect.
function subscribeToSearch(notify) {
  window.addEventListener("popstate", notify);
  return () => window.removeEventListener("popstate", notify);
}
const getSearchSnapshot = () => window.location.search;
const getServerSearchSnapshot = () => null;

function ReadMap({
  onBounds, onReady, startBounds, selected, properties, mode, drawing, onPoint, points,
}) {
  const map = useMap();

  useMapEvents({
    moveend: () => onBounds(getMapBounds(map)),
    click: (event) => {
      if (drawing) onPoint([event.latlng.lat, event.latlng.lng]);
    },
  });

  useEffect(() => {
    map.fitBounds([
      [startBounds.south, startBounds.west],
      [startBounds.north, startBounds.east],
    ]);
    onReady(map);
    onBounds(getMapBounds(map));
  }, [map, onBounds, onReady, startBounds]);

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 100);
    return () => clearTimeout(timer);
  }, [mode, map]);

  useEffect(() => {
    const p = properties.find((property) => property._id === selected);
    if (p && !map.getBounds().contains([p.location.lat, p.location.lng])) {
      map.panTo([p.location.lat, p.location.lng]);
    }
  }, [selected, properties, map]);

  return points.length >= 2
    ? <Polygon positions={points} pathOptions={{ color: "#067476", fillOpacity: 0.12 }} />
    : null;
}
function PropertyResult({p,selected,onSelect}){
  return <article id={`result-${p._id}`} className={`rounded-2xl border bg-white p-3 flex gap-3 min-w-0 ${selected?"border-teal-600 ring-1 ring-teal-600":"border-slate-200"}`}>
    <button type="button" onClick={onSelect} className="w-24 sm:w-32 h-24 sm:h-28 shrink-0 rounded-xl overflow-hidden bg-slate-100" aria-label={`Show ${p.title} on map`}>
      {p.images?.[0]?.url?<Image src={p.images[0].url} alt={p.title} width={256} height={224} unoptimized loading="lazy" className="h-full w-full object-cover"/>:<span className="text-xs text-slate-500">No image</span>}
    </button>
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2"><strong className="text-lg text-slate-900">{price(p)}</strong><span className="text-xs uppercase text-teal-700">{p.listingType}</span></div>
      <Link href={`/properties/${p._id}`} className="font-semibold break-words hover:underline">{p.title}</Link>
      <p className="text-xs text-slate-500 break-words mt-1">{[p.address,p.city,p.state].filter(Boolean).join(", ")}</p>
      <p className="mt-2 text-xs text-slate-600">{p.beds||0} BHK · {p.baths||0} baths · {p.areaSqFt||"—"} sqft · {p.propertyType}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2"><button onClick={onSelect} className="text-xs font-semibold text-teal-700">Show on map</button><CompareButton id={p._id}/></div>
    </div>
  </article>;
}
export default function ExploreMap() {
  const urlSearch = useSyncExternalStore(
    subscribeToSearch,
    getSearchSnapshot,
    getServerSearchSnapshot,
  );

  if (urlSearch === null) {
    return (
      <main className="min-h-screen bg-[#f6f8fb] p-6 text-sm text-slate-600" role="status">
        Loading map…
      </main>
    );
  }

  return <ExploreMapContent key={urlSearch} urlSearch={urlSearch} />;
}

function ExploreMapContent({ urlSearch }) {
  const [start] = useState(() => readSavedSearch(urlSearch));
  const [filters, setFilters] = useState(start.filters);
  const [applied, setApplied] = useState(start.filters);
  const [bounds, setBounds] = useState(start.bounds);
  const [searched, setSearched] = useState(start.bounds);
  const [response, setResponse] = useState(null);
  const [searchVersion, setSearchVersion] = useState(0);
  const [selection, setSelection] = useState(null);
  const [mode, setMode] = useState("split");
  const [drawing, setDrawing] = useState(false);
  const [points, setPoints] = useState(start.polygon);
  const [polygon, setPolygon] = useState(start.polygon);
  const [geoMessage, setGeoMessage] = useState(start.message);
  const [locations, setLocations] = useState(start.locations);
  const [appliedLocations, setAppliedLocations] = useState(start.locations);
  const mapRef = useRef(null);
  const listRef = useRef(null);
  const initialFit = useRef(start.hasSavedSearch);

  // Key responses and selections by their request. A new request immediately
  // derives a loading state without a synchronous setState in useEffect.
  const params = new URLSearchParams({ ...searched, limit: "150" });
  for (const [key, value] of Object.entries(applied)) {
    if (value !== "") params.set(key, value);
  }
  if (appliedLocations.length) {
    params.set("localities", JSON.stringify(
      appliedLocations.map(({ city, state, address }) => ({ city, state, address })),
    ));
  }
  if (polygon.length >= 3) params.set("polygon", JSON.stringify(polygon));
  const queryString = params.toString();
  const requestKey = JSON.stringify([queryString, searchVersion]);
  const loading = response?.key !== requestKey;
  const result = loading ? emptyResult : response.result;
  const error = loading ? "" : response.error;
  const selected = selection?.key === requestKey ? selection.id : null;
  const refreshSearch = () => setSearchVersion((version) => version + 1);

  const savedCriteria={...searched,...applied,...(appliedLocations.length?{localities:JSON.stringify(appliedLocations.map(({city,state,address})=>({city,state,address})))}:{}),...(polygon.length>=3?{polygon:JSON.stringify(polygon)}:{})};
  const locationKey=p=>JSON.stringify([p.city,p.state,p.address||""]);
  const fit=(b)=>mapRef.current?.fitBounds([[b.south,b.west],[b.north,b.east]],{padding:[24,24],maxZoom:14});
  const applyFilters=()=>{
    initialFit.current=true;
    const changed=JSON.stringify(locations)!==JSON.stringify(appliedLocations);
    const next=changed?localityBounds(locations):null;
    if(next){setMode(old=>old==="list"?"split":old);fit(next);setSearched(next);setPolygon([]);setPoints([]);setDrawing(false);}
    else setSearched({...bounds});
    setApplied({...filters});setAppliedLocations([...locations]);
    refreshSearch();
  };
  const update=(key,value)=>setFilters(old=>({...old,[key]:value}));
  const onReady = useCallback((map) => { mapRef.current = map; }, []);
  const onPoint = useCallback(
    (point) => setPoints((old) => old.length < 60 ? [...old, point] : old),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();

    async function loadProperties() {
      try {
        const res = await fetch(`/api/properties/map?${queryString}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Map search failed");
        if (!controller.signal.aborted) {
          setResponse({ key: requestKey, result: data, error: "" });
        }
      } catch (error) {
        if (!controller.signal.aborted && error.name !== "AbortError") {
          setResponse({
            key: requestKey,
            result: emptyResult,
            error: error.message || "Map search failed",
          });
        }
      }
    }

    loadProperties();
    return () => controller.abort();
  }, [queryString, requestKey]);
  useEffect(()=>{
    if(initialFit.current||loading||!result.properties.length||!mapRef.current)return;
    initialFit.current=true;
    const b=L.latLngBounds(result.properties.map(p=>[p.location.lat,p.location.lng]));
    mapRef.current.fitBounds(b,{padding:[75,75],maxZoom:13});
  },[loading,result]);
  const search=()=>{if(JSON.stringify(locations)!==JSON.stringify(appliedLocations)){applyFilters();return;}initialFit.current=true;setSearched({...bounds});setApplied({...filters});setAppliedLocations([...locations]);refreshSearch();};
  function select(p,scroll=false){
    setSelection({ key: requestKey, id: p._id }); if(mode==="list")setMode("split");
    if(!scroll){const m=mapRef.current;if(m){if(mode==="list")requestAnimationFrame(()=>{m.invalidateSize();m.setView([p.location.lat,p.location.lng],Math.max(m.getZoom(),16));});else m.setView([p.location.lat,p.location.lng],Math.max(m.getZoom(),16));}}
    if(scroll&&mode==="map")setMode("split");
    if(scroll)requestAnimationFrame(()=>document.getElementById(`result-${p._id}`)?.scrollIntoView({block:"nearest",behavior:"smooth"}));
  }
  function locate(){
    if(!navigator.geolocation){setGeoMessage("Location unavailable in this browser.");return;}
    navigator.geolocation.getCurrentPosition(p=>{mapRef.current?.setView([p.coords.latitude,p.coords.longitude],13);setGeoMessage("Map moved to your location. Select Search this area.");},()=>setGeoMessage("Location permission unavailable."),{timeout:10000});
  }
  function finish(){
    if(points.length<3){setGeoMessage("Select at least three boundary points.");return;}
    setDrawing(false);setPolygon(points);setApplied({...filters});setAppliedLocations([...locations]);setSearched({...bounds});setGeoMessage("");refreshSearch();
  }
  const moved=Object.keys(initial).some(k=>Math.abs(bounds[k]-searched[k])>0.0001);
  return <main className="min-h-screen bg-[#f6f8fb] text-slate-900">
    <header className="nm-brand-header text-white px-4 sm:px-6 py-4">
      <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
        <div><Link href="/" className="text-xs font-semibold text-nestme-gold">← NestMe home</Link><h1 className="text-2xl font-black">Explore properties</h1><p className="text-sm text-slate-200">Discover homes and investments on the map.</p></div>
        <div className="flex flex-wrap items-center gap-3"><Link href="/compare" className={btn}>Compare</Link><Link href="/shortlists" className={btn}>Shortlists</Link><Link href="/locality-insights" className={btn}>Insights</Link><SaveSearchButton criteria={savedCriteria} disabled={loading||!!error||drawing}/><div className="flex gap-1" aria-label="View mode">{["split","map","list"].map(v=><button key={v} onClick={()=>setMode(v)} aria-pressed={mode===v} className={`${btn} ${mode===v?"!bg-teal-700 !text-white !border-teal-400":""}`}>{v==="split"?"Map + list":v==="map"?"Map":"List"}</button>)}</div></div>
      </div>
    </header>
    <form onSubmit={e=>{e.preventDefault();applyFilters();}} className="relative z-[600] max-w-[1600px] mx-auto p-3 sm:p-4 flex flex-wrap items-center gap-2">
      <ExploreLocationSearch value={filters.q} onChange={v=>update("q",v)} selected={locations} onSelect={p=>setLocations(old=>old.length<8?[...old,p]:old)} onRemove={p=>setLocations(old=>old.filter(x=>locationKey(x)!==locationKey(p)))} onClear={()=>setLocations([])}/>
      {[
        ["listingType","Purpose",[["","All purposes"],["sale","Buy"],["rent","Rent"],["lease","Lease"]]],
        ["propertyType","Property type",[["","All types"],["apartment","Apartment"],["villa","Villa"],["plot","Plot"],["commercial","Commercial"]]],
        ["beds","Bedrooms",[["","Any BHK"],["1","1 BHK"],["2","2 BHK"],["3","3 BHK"],["4","4 BHK"],["5+","5+ BHK"]]],
        ["sort","Sort",[["latest","Newest"],["oldest","Oldest"],["priceLow","Price: low to high"],["priceHigh","Price: high to low"]]]
      ].map(([k,label,opts])=><select key={k} className={input} aria-label={label} value={filters[k]} onChange={e=>update(k,e.target.value)}>{opts.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>)}
      <input aria-label="Minimum price in rupees" type="number" min="0" placeholder="Min ₹" className={`${input} w-28`} value={filters.minPrice} onChange={e=>update("minPrice",e.target.value)}/>
      <input aria-label="Maximum price in rupees" type="number" min="0" placeholder="Max ₹" className={`${input} w-28`} value={filters.maxPrice} onChange={e=>update("maxPrice",e.target.value)}/>
      <button type="submit" className="rounded-xl bg-teal-700 hover:bg-teal-800 nm-brand-action text-white font-semibold px-4 py-2 text-sm">Apply filters</button>
      <button type="button" className={btn} onClick={()=>{setFilters(empty);setApplied(empty);setLocations([]);setAppliedLocations([]);setPolygon([]);setPoints([]);setDrawing(false);setSearched({...bounds});refreshSearch();}}>Reset</button>
    </form>
    <section className={`max-w-[1600px] mx-auto px-3 sm:px-4 pb-5 grid gap-3 ${mode==="split"?"lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]":"grid-cols-1"}`}>
      <div className={`${mode==="list"?"hidden":""} min-w-0 relative isolate rounded-2xl border border-slate-200 overflow-hidden h-[54vh] min-h-[340px] lg:h-[calc(100dvh-205px)]`}>
        <MapContainer center={[17.4,78.48]} zoom={11} minZoom={3} maxBounds={[[-85,-180],[85,180]]} worldCopyJump className="h-full w-full">
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"/>
          <ReadMap startBounds={start.bounds} onBounds={setBounds} onReady={onReady} selected={selected} properties={result.properties} mode={mode} drawing={drawing} onPoint={onPoint} points={points}/>
          {!drawing&&<ExploreMarkers properties={result.properties} selected={selected} onSelect={select} price={price}/>}
        </MapContainer>
        <div className="absolute z-[500] top-3 left-12 right-3 flex flex-wrap justify-center gap-2 pointer-events-none">
          <button type="button" onClick={search} className={`${btn} pointer-events-auto ${moved?"ring-2 ring-teal-500":""}`}>Search this area</button>
          <button type="button" onClick={locate} className={`${btn} pointer-events-auto`}>My location</button>
          <button type="button" onClick={()=>{setDrawing(true);setPoints([]);if(polygon.length>=3)refreshSearch();setPolygon([]);setGeoMessage("Click map points to draw your search boundary.");}} className={`${btn} pointer-events-auto`}>Draw area</button>
          {drawing&&<button type="button" onClick={finish} className={`${btn} pointer-events-auto`}>Finish ({points.length})</button>}
          {(drawing||polygon.length>0)&&<button type="button" onClick={()=>{setDrawing(false);setPoints([]);if(polygon.length>=3)refreshSearch();setPolygon([]);setGeoMessage("");}} className={`${btn} pointer-events-auto`}>Clear area</button>}
        </div>
        {geoMessage&&<p role="status" className="absolute z-[500] bottom-7 left-3 right-3 bg-white rounded-xl p-2 text-xs shadow">{geoMessage}</p>}
      </div>
      <aside ref={listRef} className={`${mode==="map"?"hidden":""} min-w-0 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 lg:max-h-[calc(100dvh-205px)] lg:overflow-y-auto`}>
        <div className="flex items-center justify-between gap-2 mb-3"><h2 className="font-bold">{loading?"Searching…":`${result.total} properties found`}</h2><Link href="/properties" className="text-xs text-teal-700 font-semibold">All listings</Link></div>
        {error&&<div role="alert" className="rounded-xl bg-red-50 p-3 text-red-700 text-sm">{error}<button onClick={refreshSearch} className="ml-2 underline">Retry</button></div>}
        {!loading&&!error&&result.properties.length===0&&<div className="rounded-xl bg-slate-50 p-5 text-sm text-slate-600">No matching mapped listings. Move the map, change filters or browse all listings. Properties without coordinates are not shown here.</div>}
        {result.truncated&&<p className="text-xs text-amber-800 mb-2">Showing {result.returned} of {result.total}. Zoom in to see more.</p>}
        <div className="space-y-3">{result.properties.map(p=><PropertyResult key={p._id} p={p} selected={p._id===selected} onSelect={()=>select(p)}/>)}</div>
      </aside>
    </section>
  </main>;
}

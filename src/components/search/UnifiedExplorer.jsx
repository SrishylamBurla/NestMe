"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ListingImage from "@/components/ListingImage";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-hot-toast";
import { useAuth } from "@/hooks/useAuth";
import { useGetSavedPropertiesQuery, useToggleSavePropertyMutation } from "@/store/services/savedApi";
import CompareButton from "@/components/discovery/CompareButton";
import SaveSearchButton from "./SaveSearchButton";
import ExploreLocationSearch from "./ExploreLocationSearch";
import { normalizeSavedCriteria } from "@/lib/savedSearchCriteria";
import { parseLocalities } from "@/lib/exploreLocalities";
import { exploreHref, exploreParams, readExploreURL, FILTER_OPTIONS, titleForCriteria, withArea, withoutArea, explorerPrice, validMapLocation } from "@/lib/unifiedExplore";
import styles from "./unifiedExplorer.module.css";

const PropertyMap = dynamic(() => import("./UnifiedExploreMap"), {
  ssr: false,
  loading: () => <div className={styles.mapPlaceholder} role="status">Loading map…</div>,
});
const emptyResult = { properties: [], total: 0, mappedOnPage: 0, pageSize: 12, totalPages: 1 };
const filterKeys = ["q","city","listingType","propertyType","beds","furnishing","minPrice","maxPrice","sort"];
const locationKey = p => JSON.stringify([p.city,p.state,p.address||""]);
function Icon({ name }) { return <span className="material-symbols-outlined" aria-hidden="true">{name}</span>; }

function FilterSelect({ name, label, value, onChange }) {
  const options = FILTER_OPTIONS[name];
  const known = options.some(([key]) => key === value);
  const multiLabel = value.split(",").map(key=>options.find(([v])=>v===key)?.[1]||key).join(", ");
  return <label className={styles.field}><span>{label}</span>
    <select aria-label={label} value={value} onChange={e=>onChange(name,e.target.value)}>
      {!known && value && <option value={value}>{multiLabel}</option>}
      {options.map(([key,text])=><option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
}

function SearchFilters({ criteria, onApply, onReset }) {
  const [draft,setDraft] = useState(() => Object.fromEntries(filterKeys.map(key=>[key,criteria[key] || (key==="sort"?"latest":"")])));
  const [locations,setLocations] = useState(()=>parseLocalities(criteria.localities));
  const [error,setError] = useState("");
  const update = (key,value) => setDraft(old=>({...old,[key]:value}));
  function apply(values) {
    try {
      const localities=locations.length ? JSON.stringify(locations.map(({city,state,address})=>({city,state,address:address||""}))) : "";
      const next = {...criteria,...values,localities};
      // Changing text/locality selection replaces any old geographic restriction.
      const changed = ["q","city","localities"].some(key=>(next[key]||"")!==(criteria[key]||""));
      onApply(normalizeSavedCriteria(changed?withoutArea(next):next));
      setError("");
    } catch(error){setError(error.message);}
  }
  function submit(event) { event.preventDefault(); apply(draft); }
  const moreActive=Boolean(criteria.beds||criteria.furnishing||criteria.minPrice||criteria.maxPrice||criteria.city);
  return <form className={styles.filters} onSubmit={submit}>
    <div className={styles.filterMain}>
      <div className={styles.searchField}>
        <span className={styles.fieldLabel}>Location or project</span>
        <ExploreLocationSearch value={draft.q} onChange={v=>update("q",v)} selected={locations} onSelect={p=>setLocations(old=>old.length<8?[...old,p]:old)} onRemove={p=>setLocations(old=>old.filter(item=>locationKey(item)!==locationKey(p)))} onClear={()=>setLocations([])}/>
      </div>
      <FilterSelect name="listingType" label="Purpose" value={draft.listingType} onChange={update}/>
      <FilterSelect name="propertyType" label="Property type" value={draft.propertyType} onChange={update}/>
      <button type="submit" className={styles.primary}><Icon name="search"/> Search properties</button>
    </div>
    <div className={styles.filterBottom}>
      <details className={styles.moreFilters}>
        <summary><Icon name="tune"/> More filters {moreActive&&<span className={styles.activeDot} aria-label="Additional filters active"/>}</summary>
        <div className={styles.extraFields}>
          <label className={styles.field}><span>City</span><input aria-label="City" maxLength={100} value={draft.city} onChange={e=>update("city",e.target.value)} placeholder="Any city"/></label>
          <FilterSelect name="beds" label="Bedrooms" value={draft.beds} onChange={update}/>
          <FilterSelect name="furnishing" label="Furnishing" value={draft.furnishing} onChange={update}/>
          <label className={styles.field}><span>Minimum price (₹)</span><input min="0" max={Number.MAX_SAFE_INTEGER} type="number" step="any" value={draft.minPrice} placeholder="No minimum" onChange={e=>update("minPrice",e.target.value)}/></label>
          <label className={styles.field}><span>Maximum price (₹)</span><input min="0" max={Number.MAX_SAFE_INTEGER} type="number" step="any" value={draft.maxPrice} placeholder="No maximum" onChange={e=>update("maxPrice",e.target.value)}/></label>
          <button className={styles.primary} type="submit">Apply filters</button>
        </div>
      </details>
      <div className={styles.filterSort}>
        <FilterSelect name="sort" label="Sort by" value={draft.sort} onChange={(key,value)=>{update(key,value);apply({...draft,sort:value});}}/>
        <button type="button" className={styles.reset} onClick={()=>{setDraft(Object.fromEntries(filterKeys.map(key=>[key,key==="sort"?"latest":""])));setLocations([]);setError("");onReset();}}>Reset filters</button>
      </div>
    </div>
    {error&&<p className={styles.filterError} role="alert">{error}</p>}
  </form>;
}

function AppliedFilters({ criteria, onRemove, onClearArea }) {
  const chips=[];
  for(const key of ["q","city","listingType","propertyType","beds","furnishing","minPrice","maxPrice"]) {
    if(!criteria[key]) continue;
    const value=criteria[key];
    const text=FILTER_OPTIONS[key] ? value.split(",").map(v=>FILTER_OPTIONS[key].find(([k])=>k===v)?.[1]||v).join(", ") : (key==="minPrice"||key==="maxPrice") ? `${key==="minPrice"?"From":"Up to"} ₹${Number(value).toLocaleString("en-IN")}` : value;
    chips.push([key,text]);
  }
  if(criteria.localities) chips.push(["localities",parseLocalities(criteria.localities).map(p=>p.address||p.city).join(" · ")]);
  if(!chips.length&&!criteria.north) return null;
  return <div className={styles.chips} aria-label="Applied filters">
    {chips.map(([key,text])=><button type="button" key={key} onClick={()=>onRemove(key)} aria-label={`Remove filter ${text}`}>{text}<Icon name="close"/></button>)}
    {criteria.north&&<button type="button" className={styles.areaChip} onClick={onClearArea} aria-label="Remove map area filter"><Icon name="map"/>{criteria.polygon?"Drawn area":"Map area selected"}<Icon name="close"/></button>}
  </div>;
}

function PropertyResult({ property:p, selected, onShowMap, user, saved }) {
  const [failed,setFailed]=useState(false);
  const [toggleSave,{isLoading:saving}]=useToggleSavePropertyMutation();
  const router=useRouter();
  const hasMap=validMapLocation(p.location);
  const type=FILTER_OPTIONS.propertyType.find(([k])=>k===p.propertyType)?.[1]||p.propertyType;
  const purpose=FILTER_OPTIONS.listingType.find(([k])=>k===p.listingType)?.[1]||p.listingType;
  async function save() {
    if(!user){router.push("/login");return;}
    try{await toggleSave(p._id).unwrap();}catch{toast.error("Unable to update favourites. Please try again.");}
  }
  return <article id={`result-${p._id}`} className={`${styles.card} ${selected?styles.selectedCard:""}`}>
    <div className={styles.cardImage}>
      <Link prefetch={false} href={`/properties/${p._id}`} aria-label={`View ${p.title||"property"}`}>
        {p.images?.[0]?.url&&!failed ? <ListingImage src={p.images[0].url} alt={p.title||"Property"} width={640} height={400} sizes="(max-width: 520px) 96vw, (max-width: 1050px) 48vw, (max-width: 1250px) 32vw, (max-width: 1540px) 24vw, 370px" loading="lazy" onError={()=>setFailed(true)}/> : <span className={styles.noImage}><Icon name="home_work"/>Photo unavailable</span>}
      </Link>
      <span className={styles.purposeBadge}>{purpose}</span>
      <button type="button" className={`${styles.favourite} ${saved?styles.favouriteActive:""}`} onClick={save} disabled={saving} aria-pressed={saved} aria-label={saved?"Remove from favourites":"Save property"}><Icon name="favorite"/></button>
    </div>
    <div className={styles.cardBody}>
      <p className={styles.price}>{explorerPrice(p)}</p>
      <Link prefetch={false} href={`/properties/${p._id}`} className={styles.cardTitle}>{p.title||"Property"}</Link>
      <p className={styles.cardAddress}><Icon name="location_on"/>{[p.address,p.city,p.state].filter(Boolean).join(", ")||"Location not provided"}</p>
      <div className={styles.specs}>{Number(p.beds)>0&&<span><Icon name="bed"/>{p.beds} beds</span>}{Number(p.baths)>0&&<span><Icon name="bathtub"/>{p.baths} baths</span>}{Number(p.areaSqFt)>0&&<span><Icon name="square_foot"/>{Number(p.areaSqFt).toLocaleString("en-IN")} sqft</span>}{type&&<span>{type}</span>}</div>
      <div className={styles.cardActions}><CompareButton id={p._id}/>{hasMap?<button type="button" className={styles.mapLink} onClick={()=>onShowMap(p)}><Icon name="map"/> Show on map</button>:<span className={styles.noMap}><Icon name="location_off"/> Map pin unavailable</span>}</div>
    </div>
  </article>;
}

export default function UnifiedExplorer() {
  const search = useSearchParams().toString();
  const router=useRouter();
  const { criteria, page, view, error: urlError }=useMemo(()=>readExploreURL(search),[search]);
  const { user }=useAuth();
  const { data:savedData }=useGetSavedPropertiesQuery(undefined,{skip:!user});
  const savedIds=new Set((savedData?.saved||[]).map(item=>String(item.property?._id||item.property)));
  const [response,setResponse]=useState(null);
  const [retry,setRetry]=useState(0);
  const [selection,setSelection]=useState(null);
  const criteriaKey=exploreParams(criteria).toString();
  const query=exploreParams(criteria,{page}).toString();
  const requestKey=JSON.stringify([query,retry]);
  const loading=!urlError&&response?.key!==requestKey;
  const error=urlError||(!loading&&response?.key===requestKey?response.error:"");
  const result=!loading&&!error&&response?.key===requestKey?response.data:emptyResult;
  const mapped=useMemo(()=>result.properties.filter(p=>validMapLocation(p.location)),[result.properties]);
  const bounds=useMemo(()=>criteria.north?Object.fromEntries(["north","south","east","west"].map(key=>[key,Number(criteria[key])])):null,[criteria]);
  const polygon=useMemo(()=>criteria.polygon?JSON.parse(criteria.polygon):[],[criteria]);
  const selected=selection?.key===requestKey?selection.id:null;
  useEffect(()=>{
    if(!selected||view==="list")return;
    if(selection.target==="list"&&view!=="split")return;
    const frame=requestAnimationFrame(()=>{
      const element=document.getElementById(selection.target==="map"?"explore-map":`result-${selected}`);
      element?.scrollIntoView({block:"nearest",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
    });
    return()=>cancelAnimationFrame(frame);
  },[selected,selection,view]);
  useEffect(()=>{
    if(urlError)return;
    const controller=new AbortController();
    fetch(`/api/properties/explore?${query}`,{signal:controller.signal,cache:"no-store"})
      .then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.message||"Property search failed");return data;})
      .then(data=>{if(!controller.signal.aborted)setResponse({key:requestKey,data,error:""});})
      .catch(e=>{if(!controller.signal.aborted)setResponse({key:requestKey,data:emptyResult,error:e.message||"Property search failed"});});
    return()=>controller.abort();
  },[query,requestKey,urlError]);

  function navigate(next, nextPage=1, nextView=view) {
    router.push(exploreHref(next,{page:nextPage,view:nextView}),{scroll:false});
  }
  function removeFilter(key) {
    const next={...criteria};
    delete next[key];
    navigate(["q","city","localities"].includes(key)?withoutArea(next):next);
  }
  function select(property,fromMap=false) {
    setSelection({key:requestKey,id:property._id,target:fromMap?"list":"map"});
    if(!fromMap&&view==="list")navigate(criteria,page,"split");
  }
  const pageStart=result.total&&result.properties.length?(page-1)*result.pageSize+1:0;
  const pageEnd=pageStart?Math.min(result.total,pageStart+result.properties.length-1):0;
  return <main className={styles.shell}>
    <header className={styles.header}>
      <div className={styles.container}>
        <div className={styles.brandRow}>
          <Link href="/" className={styles.brand} aria-label="NestMe home"><Image src="/splashlogo.png" width={43} height={43} alt=""/><span>NestMe</span></Link>
          <nav className={styles.headerLinks} aria-label="Property tools"><Link href="/rental-finder" aria-label="AI Rental Income Finder"><Icon name="auto_awesome"/><span>AI Rental Finder</span></Link><Link href="/saved" aria-label="Saved properties"><Icon name="favorite"/><span>Saved</span></Link><Link href="/compare" aria-label="Compare properties"><Icon name="compare_arrows"/><span>Compare</span></Link><Link href="/locality-insights" aria-label="Locality Explorer"><Icon name="location_city"/><span>Localities</span></Link></nav>
        </div>
        <div className={styles.headingRow}><div><h1>{titleForCriteria(criteria)}</h1><p>One search. Switch between listings and the map without losing your filters.</p></div><SaveSearchButton criteria={criteria} disabled={loading||!!error}/></div>
      </div>
    </header>
    <div className={styles.container}>
      <SearchFilters key={criteriaKey+urlError} criteria={criteria} onApply={next=>navigate(next)} onReset={()=>navigate({})}/>
      <div className={styles.resultHeader}>
        <div aria-live="polite"><h2>{loading?"Finding properties…":error?"Search unavailable":`${result.total.toLocaleString("en-IN")} ${result.total===1?"property":"properties"}`}</h2><p>{criteria.north?"Within the selected map area":"All matching locations"}{!loading&&!error&&pageStart>0?` · Showing ${pageStart}–${pageEnd}`:""}</p></div>
        <div className={styles.viewToggle} role="group" aria-label="Results view">
          {[["list","view_list","List"],["map","map","Map"],["split","view_sidebar","Map + list"]].map(([value,icon,label])=><button type="button" key={value} aria-pressed={view===value} onClick={()=>navigate(criteria,page,value)}><Icon name={icon}/>{label}</button>)}
        </div>
      </div>
      <AppliedFilters criteria={criteria} onRemove={removeFilter} onClearArea={()=>navigate(withoutArea(criteria))}/>
      {!loading&&!error&&result.properties.length>0&&<p className={styles.mapNote}><Icon name="location_on"/>{mapped.length} of {result.properties.length} listings on this page have a map pin.{mapped.length<result.properties.length?" Other listings remain visible in the list.":""} Moving the map does not change results until you select Search this area.</p>}
      {error?<div className={styles.empty} role="alert"><Icon name="error_outline"/><h3>Unable to show properties</h3><p>{error}</p><button type="button" className={styles.primary} onClick={()=>urlError?navigate({}):setRetry(n=>n+1)}>{urlError?"Reset search":"Try again"}</button></div>:
        <div className={`${styles.results} ${view==="split"?styles.split:""}`} data-view={view}>
          {view!=="list"&&<div className={styles.mapColumn} id="explore-map">{loading?<div className={styles.mapPlaceholder} role="status">Finding matching listings…</div>:<PropertyMap key={query} properties={mapped} bounds={bounds} polygon={polygon} selected={selected} onSelect={select} onArea={(area,points)=>navigate(withArea(criteria,area,points))} onClearArea={()=>navigate(withoutArea(criteria))} onListView={()=>navigate(criteria,page,"list")}/>}</div>}
          {view!=="map"&&<section aria-label="Property listings" className={styles.listColumn}>
            {loading?<div className={styles.cards} aria-busy="true">{Array.from({length:6},(_,i)=><div key={i} className={styles.skeleton}/>)}</div>:result.properties.length?<div className={styles.cards}>{result.properties.map(p=><PropertyResult key={p._id} property={p} selected={selected===p._id} onShowMap={select} user={user} saved={savedIds.has(String(p._id))}/>)}</div>:<div className={styles.empty}><Icon name="search_off"/><h3>No matching listings</h3><p>{page>1?"This results page is no longer available. Go back to the first page.":"Adjust your filters or clear the selected map area to widen your search."}</p><button type="button" className={styles.primary} onClick={()=>page>1?navigate(criteria):navigate({})}>{page>1?"First page":"Clear filters"}</button>{criteria.north&&<button className={styles.reset} onClick={()=>navigate(withoutArea(criteria))}>Clear map area only</button>}</div>}
          </section>}
          {view==="map"&&!loading&&result.properties.length===0&&<div className={styles.empty}><h3>No matching listings</h3><button type="button" className={styles.primary} onClick={()=>navigate(criteria.north?withoutArea(criteria):{})}>Widen search</button></div>}
        </div>}
      {!loading&&!error&&(result.totalPages>1||page>1)&&<nav className={styles.pagination} aria-label="Results pages"><button type="button" disabled={page<=1} onClick={()=>navigate(criteria,page-1)}>Previous</button><span>Page {page} of {result.totalPages}</span><button type="button" disabled={page>=result.totalPages} onClick={()=>navigate(criteria,page+1)}>Next</button></nav>}
      {!loading&&!error&&result.pageLimitReached&&<p className={styles.mapNote}>Narrow your filters to browse beyond the first {result.totalPages*result.pageSize} results.</p>}
    </div>
  </main>;
}

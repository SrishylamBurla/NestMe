"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Header from "@/components/Header";
import { normalizeRentalCriteria } from "@/lib/rentalFinder";
import styles from "./rental-finder.module.css";

const initial = { city: "", state: "", locality: "", propertyType: "", beds: "", maxPrice: "" };
const examples = [
  "2 BHK apartments in Hyderabad under 80 lakh",
  "Villas in Tellapur, Hyderabad under 2 crore",
  "Commercial properties in Hyderabad under 1 crore",
];
const typeNames = { apartment: "Apartment", villa: "Villa", commercial: "Commercial" };
function Icon({ name }) { return <span className={`material-symbols-outlined ${styles.icon}`} aria-hidden="true">{name}</span>; }
function money(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  const fmt = value => value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return n >= 1e7 ? `₹${fmt(n / 1e7)} Cr` : n >= 1e5 ? `₹${fmt(n / 1e5)} L` : `₹${fmt(n)}`;
}
async function readResponse(response) {
  const body = await response.json();
  if (!response.ok) throw new Error(body.message || "Please try again.");
  return body;
}
function ResultCard({ property }) {
  const [failed, setFailed] = useState(false);
  const e = property.evidence;
  const image = property.images?.[0]?.url;
  return <article className={styles.card}>
    <Link className={styles.photo} href={`/properties/${property._id}`}>
      {image && !failed ? <Image src={image} alt={property.title || "Property"} fill sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw" unoptimized onError={()=>setFailed(true)}/> : <div className={styles.noPhoto}><Icon name="home_work"/> Photo unavailable</div>}
      <span className={styles.saleTag}>For sale · {typeNames[property.propertyType]}</span>
    </Link>
    <div className={styles.cardBody}>
      <div className={styles.ask}>{e.saleAsk === null ? "Confirm price" : money(e.saleAsk)}</div>
      <Link className={styles.propertyTitle} href={`/properties/${property._id}`}>{property.title}</Link>
      <p className={styles.location}><Icon name="location_on"/>{[property.address, property.city, property.state].filter(Boolean).join(", ")}</p>
      <div className={styles.specs}>{property.beds > 0 && <span><Icon name="bed"/>{property.beds} BHK</span>}{property.areaSqFt > 0 && <span><Icon name="square_foot"/>{Number(property.areaSqFt).toLocaleString("en-IN")} sqft</span>}</div>
      <div className={styles.evidence}>
        <div className={styles.evidenceTitle}><Icon name="analytics"/><strong>Rental evidence</strong><span>{e.count} matched</span></div>
        {e.median !== null ? <>
          <p className={styles.assumption}>Scenario if rental asking prices are monthly</p>
          <div className={styles.metrics}>
            <div><small>Median monthly ask</small><strong>{money(e.median)}</strong></div>
            <div><small>Gross annual yield</small><strong>{e.grossYieldPct == null ? "—" : `${e.grossYieldPct.toFixed(2)}%`}</strong></div>
          </div>
          <p className={styles.range}>Observed asking-price range: {money(e.min)} – {money(e.max)}</p>
        </> : <p className={styles.noEstimate}><Icon name="info"/> No reliable estimate yet</p>}
        {e.reason && <p className={styles.reason}>{e.reason}</p>}
        {e.capped && <p className={styles.reason}>Based on up to 30 recent matching rental listings before validation.</p>}
        {e.comparables.length > 0 && <details className={styles.comparables}><summary>View {e.comparables.length} comparable {e.comparables.length===1?"listing":"listings"}</summary>
          <ul>{e.comparables.map(item=><li key={item._id}><Link href={`/properties/${item._id}`}>{item.title || "Rental listing"} <Icon name="arrow_outward"/></Link><span>{money(item.price)} asking · {item.areaSqFt} sqft</span></li>)}</ul>
        </details>}
      </div>
      <Link href={`/properties/${property._id}`} className={styles.cardLink}>View property <Icon name="arrow_forward"/></Link>
    </div>
  </article>;
}

export default function RentalFinder() {
  const [prompt, setPrompt] = useState("");
  const [criteria, setCriteria] = useState(initial);
  const [interpretation, setInterpretation] = useState(null);
  const [interpreting, setInterpreting] = useState(false);
  const [promptError, setPromptError] = useState("");
  const [searchError, setSearchError] = useState("");
  const [request, setRequest] = useState(null);
  const [response, setResponse] = useState(null);
  const interpretController = useRef(null);
  const filtersHeading = useRef(null);
  useEffect(()=>()=>interpretController.current?.abort(), []);
  useEffect(()=>{
    if (!request) return;
    const controller = new AbortController();
    fetch("/api/properties/rental-finder?" + request.params, { signal: controller.signal, cache: "no-store" })
      .then(readResponse)
      .then(data=>{ if (!controller.signal.aborted) setResponse({ request, data, error: "" }); })
      .catch(error=>{ if (!controller.signal.aborted) setResponse({ request, data: null, error: error.message }); });
    return ()=>controller.abort();
  },[request]);

  function change(field, value) {
    setCriteria(previous=>({ ...previous, [field]: value, ...(field==="propertyType" && value==="commercial" ? {beds:""} : {}) }));
    setSearchError("");
  }
  async function interpret(event) {
    event.preventDefault();
    if (!prompt.trim() || interpreting) return;
    interpretController.current?.abort();
    const controller = new AbortController();
    interpretController.current = controller;
    setInterpreting(true); setPromptError(""); setInterpretation(null);
    try {
      const data = await readResponse(await fetch("/api/properties/rental-finder/interpret", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({prompt}), signal:controller.signal,
      }));
      if (!controller.signal.aborted) {
        setCriteria(data.criteria);
        setSearchError("");
        setInterpretation(data);
        filtersHeading.current?.focus();
      }
    } catch (error) {
      if (!controller.signal.aborted) setPromptError(error.message);
    } finally {
      if (!controller.signal.aborted) setInterpreting(false);
    }
  }
  function search(event) {
    event.preventDefault();
    try {
      const filters = normalizeRentalCriteria(criteria);
      setSearchError("");
      setRequest({ params: new URLSearchParams({...filters,page:"1"}).toString() });
    } catch (error) { setSearchError(error.message); }
  }
  function pageTo(page) {
    if (!request) return;
    const params = new URLSearchParams(request.params);
    params.set("page", String(page));
    setRequest({params:params.toString()});
  }
  const loading = !!request && response?.request !== request;
  const data = !loading && response?.data;
  const error = !loading && response?.error;

  return <div className={styles.shell}>
    <Header/>
    <main>
      <section className={styles.hero}>
        <div className={styles.container}>
          <Link className={styles.back} href="/"><Icon name="arrow_back"/> Home</Link>
          <div className={styles.heroGrid}>
            <div>
              <div className={styles.kicker}><Icon name="auto_awesome"/> NESTME AI RENTAL FINDER</div>
              <h1>Find properties<br/> with <em>rental potential.</em></h1>
              <p>Search homes and commercial spaces to buy. Explore comparable NestMe rental listings and understand the evidence behind a possible rental-income scenario.</p>
              <Link className={styles.browse} href="/explore?listingType=rent"><Icon name="home_work"/> Looking for a home to rent instead?</Link>
            </div>
            <form onSubmit={interpret} className={styles.promptCard}>
              <label htmlFor="rental-prompt"><Icon name="auto_awesome"/> Describe what you want to buy</label>
              <textarea id="rental-prompt" maxLength={400} rows={3} required value={prompt} onChange={event=>setPrompt(event.target.value)} placeholder={examples[0]} disabled={interpreting}/>
              <div className={styles.promptBottom}><span>{prompt.length}/400</span><button className={styles.primary} disabled={interpreting||!prompt.trim()}> <Icon name="auto_awesome"/>{interpreting?"Understanding…":"AI search"}</button></div>
              <div className={styles.examples}>{examples.map(example=><button type="button" key={example} disabled={interpreting} onClick={()=>{setPrompt(example);setInterpretation(null);setPromptError("");}}>{example}</button>)}</div>
              <p className={styles.privacy}>AI-enabled searches may send your search text to the AI provider. Do not include personal details. Basic prompt matching works without AI.</p>
              {promptError && <p role="alert" className={styles.error}>{promptError}</p>}
            </form>
          </div>
        </div>
      </section>
      <div className={styles.container}>
        <section className={styles.filters}>
          <div className={styles.sectionHead}>
            <div><h2 ref={filtersHeading} tabIndex={-1}>Search purchase properties</h2><p>Set the location and purchase budget. Only available properties for sale are shown.</p></div>
            <button type="button" className={styles.secondary} disabled={interpreting} onClick={()=>{setCriteria(initial);setInterpretation(null);setSearchError("");}}>Reset filters</button>
          </div>
          {interpretation && <div role="status" className={styles.interpretation}><Icon name={interpretation.mode==="ai"?"auto_awesome":"info"}/><div><strong>{interpretation.mode==="ai"?"AI interpreted your request":"Basic search interpreted your request"}</strong><p>{interpretation.reason || "Review the extracted filters before searching."}{!criteria.city?" Enter a city to continue.":""}</p></div></div>}
          <form onSubmit={search} className={styles.filterGrid}>
            <label><span>City <span className={styles.required}>*</span></span><input required maxLength={100} value={criteria.city} placeholder="e.g. Hyderabad" onChange={e=>change("city",e.target.value)} disabled={interpreting}/></label>
            <label>State (optional)<input maxLength={100} value={criteria.state} placeholder="e.g. Telangana" onChange={e=>change("state",e.target.value)} disabled={interpreting}/></label>
            <label>Locality (optional)<input maxLength={100} value={criteria.locality} placeholder="e.g. Tellapur" onChange={e=>change("locality",e.target.value)} disabled={interpreting}/></label>
            <label>Property type<select value={criteria.propertyType} onChange={e=>change("propertyType",e.target.value)} disabled={interpreting}><option value="">All eligible types</option>{Object.entries(typeNames).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
            <label>Bedrooms<select value={criteria.beds} onChange={e=>change("beds",e.target.value)} disabled={interpreting||criteria.propertyType==="commercial"}><option value="">Any</option><option value="0">Studio / 0</option>{Array.from({length:10},(_,i)=><option key={i+1} value={String(i+1)}>{i+1} BHK</option>)}</select></label>
            <label>Maximum purchase budget<input maxLength={100} value={criteria.maxPrice} placeholder="e.g. 80 lakh" onChange={e=>change("maxPrice",e.target.value)} disabled={interpreting}/></label>
            <button className={styles.primary} disabled={interpreting||loading}><Icon name="search"/>{loading?"Searching…":"Find purchase properties"}</button>
          </form>
          {searchError && <p role="alert" className={styles.error}>{searchError}</p>}
        </section>
        <div className={styles.method}><Icon name="info"/><div><strong>How rental potential is calculated</strong><p>We compare active rental asking prices from the last 180 days in the same saved address, city, state and property type, with similar floor area, furnishing and residential bedroom count. At least three distinct matching listings are needed. NestMe does not store a verified rental payment period or actual collected rent, so monthly income and gross yield are conditional scenarios, not confirmed returns. Yield excludes vacancy, maintenance, taxes, purchase costs and financing. Confirm rental terms and the sale price independently. Plots and lease listings are excluded.</p></div></div>
        <section className={styles.results} aria-live="polite" aria-busy={loading}>
          {!request && <div className={styles.empty}><Icon name="search_insights"/><h2>Start with a city or a search request</h2><p>We will show eligible purchase listings and any matching rental evidence.</p></div>}
          {loading && <div className={styles.empty} role="status"><Icon name="hourglass_top"/><h2>Checking NestMe listings…</h2><p>Finding purchase properties and comparable rental asking prices.</p></div>}
          {error && <div className={styles.empty} role="alert"><Icon name="cloud_off"/><h2>Could not load results</h2><p>{error}</p><button className={styles.secondary} onClick={()=>setRequest({...request})}>Try again</button></div>}
          {data && <>
            <div className={styles.sectionHead}><div><h2>{data.total} {data.total===1?"purchase property":"purchase properties"}</h2><p>{[data.criteria.locality,data.criteria.city,data.criteria.state].filter(Boolean).join(", ")} · Newest first · {data.criteria.propertyType?typeNames[data.criteria.propertyType]:"All eligible types"}{data.criteria.maxPrice?` · Up to ${money(Number(data.criteria.maxPrice))}`:""}</p></div></div>
            {data.properties.length ? <div className={styles.cards}>{data.properties.map(property=><ResultCard key={property._id} property={property}/>)}</div> : <div className={styles.empty}><Icon name="search_off"/><h3>No matching properties</h3><p>Try another locality or a wider budget or property type.</p><Link className={styles.secondary} href="/explore?listingType=sale">Browse all sale properties</Link></div>}
            {data.totalPages>1 && <div className={styles.pagination}><button className={styles.secondary} disabled={data.page<=1} onClick={()=>pageTo(data.page-1)}><Icon name="chevron_left"/> Previous</button><span>Page {data.page} of {data.totalPages}</span><button className={styles.secondary} disabled={data.page>=data.totalPages} onClick={()=>pageTo(data.page+1)}>Next <Icon name="chevron_right"/></button></div>}
            {data.cappedPages && <p className={styles.reason}>Refine the filters to view results beyond the first 100 pages.</p>}
          </>}
        </section>
      </div>
    </main>
  </div>;
}

"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { localityExplorerQuery, localityMapHref, LOCALITY_PURPOSES, LOCALITY_TYPES } from "@/lib/localityExplorer";
import styles from "./locality.module.css";

const ExplorerMap = dynamic(() => import("@/components/discovery/LocalityExplorerMap"), {
  ssr: false,
  loading: () => <div className={styles.mapPlaceholder} role="status">Loading map…</div>,
});

const purposes = { sale: "Buy", rent: "Rent", lease: "Lease" };
const propertyTypes = { all: "All property types", apartment: "Apartments", villa: "Villas", plot: "Plots", commercial: "Commercial" };
const amenities = [
  ["Schools", "school"], ["Hospitals", "local_hospital"], ["Metro stations", "directions_subway"],
  ["Supermarkets", "shopping_cart"], ["Parks", "park"],
];

function Icon({ name, className = "" }) {
  return <span aria-hidden="true" className={`material-symbols-outlined ${styles.icon} ${className}`}>{name}</span>;
}

function formatPrice(n) {
  if (!Number.isFinite(n)) return "—";
  const fmt = (v) => v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  if (n >= 10000000) return `₹${fmt(n / 10000000)} Cr`;
  if (n >= 100000) return `₹${fmt(n / 100000)} L`;
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function range(summary) {
  if (!summary?.pricedCount) return "Not available";
  if (summary.min === summary.max) return formatPrice(summary.min);
  return `${formatPrice(summary.min)} – ${formatPrice(summary.max)}`;
}

function initialFilters(params) {
  const listingType = params.get("listingType");
  const propertyType = params.get("propertyType");
  return {
    city: (params.get("city") || "Hyderabad").slice(0, 100),
    state: (params.has("state") ? params.get("state") : params.has("city") && params.get("city").toLowerCase() !== "hyderabad" ? "" : "Telangana").slice(0, 100),
    locality: (params.get("locality") || "").slice(0, 100),
    listingType: LOCALITY_PURPOSES.includes(listingType) ? listingType : "sale",
    propertyType: LOCALITY_TYPES.includes(propertyType) ? propertyType : "all",
  };
}

async function fetchExplorer(filters, page, view, signal) {
  const res = await fetch("/api/properties/locality-explorer?" + localityExplorerQuery(filters, page, view), {
    signal, cache: "no-store", credentials: "same-origin",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.message || "Could not load locality data. Please try again.");
  return data;
}

const loadExplorer = (request, signal) => fetchExplorer(request.filters, request.page, "full", signal);
const loadComparison = (request, signal) => Promise.all(
  [request.left, request.right].map((locality) => fetchExplorer({ ...request.filters, locality }, 1, "summary", signal)),
);

// Derive loading from the current request instead of synchronously calling
// setState inside an effect. Abort previous requests on search/page changes.
function useRequest(request, loader) {
  const [response, setResponse] = useState(null);
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    loader(request, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResponse({ request, data, error: "" });
    }).catch((error) => {
      if (!controller.signal.aborted) setResponse({ request, data: null, error: error.message || "Unable to load data." });
    });
    return () => controller.abort();
  }, [request, loader]);

  const current = request && response?.request === request ? response : null;
  return { data: current?.data ?? null, error: current?.error || "", loading: Boolean(request && !current) };
}

function ErrorNotice({ message, onRetry }) {
  if (!message) return null;
  return <div className={styles.error} role="alert"><span>{message}</span><button type="button" onClick={onRetry}>Try again</button></div>;
}

function SearchForm({ value, onChange, onSubmit, loading }) {
  const change = (field, e) => onChange({ ...value, [field]: e.target.value });
  return (
    <form className={styles.searchForm} onSubmit={onSubmit} aria-label="Find properties by locality">
      <label><span>City</span><input required maxLength={100} value={value.city} onChange={(e) => change("city", e)} placeholder="Hyderabad" /></label>
      <label><span>State <small>(optional)</small></span><input maxLength={100} value={value.state} onChange={(e) => change("state", e)} placeholder="Telangana" /></label>
      <label className={styles.localityField}><span>Locality <small>(optional)</small></span><input maxLength={100} value={value.locality} onChange={(e) => change("locality", e)} placeholder="e.g. Tellapur" /></label>
      <label><span>Looking to</span><select value={value.listingType} onChange={(e) => change("listingType", e)}>{Object.entries(purposes).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
      <label><span>Property type</span><select value={value.propertyType} onChange={(e) => change("propertyType", e)}>{Object.entries(propertyTypes).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
      <button className={styles.primary} type="submit" disabled={loading}><Icon name="search" />{loading ? "Finding…" : "Find properties"}</button>
    </form>
  );
}

function Overview({ data }) {
  const { criteria, total, mappedTotal, summary } = data;
  const locationName = [criteria.locality, criteria.city].filter(Boolean).join(", ");
  const priceTitle = summary.pricedCount === 1 ? "Observed asking price" : "Observed asking price range";
  return (
    <section className={styles.overview} aria-label="Matching listing overview">
      <div className={styles.sectionHeading}>
        <div><h2>{locationName}</h2><p>{purposes[criteria.listingType]} · {propertyTypes[criteria.propertyType]}{criteria.state ? ` · ${criteria.state}` : ""}</p></div>
        <span className={styles.live}><span /> Available listings</span>
      </div>
      <div className={styles.metrics}>
        <article><span className={styles.metricIcon}><Icon name="home_work" /></span><span>Available properties</span><strong>{total.toLocaleString("en-IN")}</strong></article>
        <article className={styles.priceMetric}><span className={styles.metricIcon}><Icon name="currency_rupee" /></span><span>{priceTitle}</span><strong>{range(summary)}</strong><small>{summary.pricedCount} usable {summary.pricedCount === 1 ? "price" : "prices"}</small></article>
        <article><span className={styles.metricIcon}><Icon name="location_on" /></span><span>Mapped properties</span><strong>{mappedTotal.toLocaleString("en-IN")}</strong><small>With saved coordinates</small></article>
        {summary.median !== null && <article><span className={styles.metricIcon}><Icon name="monitoring" /></span><span>Median asking price</span><strong>{formatPrice(summary.median)}</strong><small>From {summary.pricedCount} usable prices</small></article>}
        {summary.medianPerSqFt !== null && <article><span className={styles.metricIcon}><Icon name="square_foot" /></span><span>Median asking price / sq ft</span><strong>{formatPrice(summary.medianPerSqFt)}</strong><small>{summary.areaSample} listings with area data</small></article>}
      </div>
      <p className={styles.note}>
        <Icon name="info" />
        <span>
          {total === 0 ? "No approved, available listings match these filters. Try another locality or property type." : summary.pricedCount === 0 ? "No consistent asking prices are available. Confirm asking prices with the listing parties." : summary.pricedCount < 5 ? "These are the actual asking prices available on NestMe. A median is shown only when at least five comparable, usable prices are available." : !summary.comparable ? "Select one property type to see comparable median statistics." : "Figures describe current listed asking prices, not completed transactions or independent valuations."}
          {summary.truncated && ` Statistics use ${summary.count.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")} listings (newest sample).`}
          {summary.count > summary.pricedCount && ` ${summary.count - summary.pricedCount} inconsistent or missing prices excluded.`}
        </span>
      </p>
    </section>
  );
}

function ListingCard({ property }) {
  const [failed, setFailed] = useState(false);
  return <Link href={`/properties/${property._id}`} className={styles.listingCard}>
    <div className={styles.listingImage}>
      {property.imageUrl && !failed
        ? <Image src={property.imageUrl} alt={property.title || "Property"} width={640} height={400} unoptimized loading="lazy" onError={() => setFailed(true)} />
        : <div className={styles.noPhoto}><Icon name="home_work" /><span>No property photo</span></div>}
      <span className={styles.listingTag}>{propertyTypes[property.propertyType] || "Property"}</span>
      <span className={styles.photoArrow}><Icon name="arrow_outward" /></span>
    </div>
    <div className={styles.listingBody}>
      <strong className={styles.listingPrice}>{property.askingPrice === null ? "Confirm asking price" : formatPrice(property.askingPrice)}</strong>
      <h3>{property.title || "Property listing"}</h3>
      <p className={styles.address}><Icon name="location_on" />{[property.address, property.city].filter(Boolean).join(", ") || "Location not specified"}</p>
      <div className={styles.specs}>
        {property.beds > 0 && <span><Icon name="bed" />{property.beds} beds</span>}
        {property.baths > 0 && <span><Icon name="bathtub" />{property.baths} baths</span>}
        {property.areaSqFt > 0 && <span><Icon name="square_foot" />{property.areaSqFt.toLocaleString("en-IN")} sq ft</span>}
      </div>
    </div>
  </Link>;
}

function ListingResults({ data, onPage }) {
  return (
    <section className={styles.panel} aria-label="Available properties">
      <div className={styles.sectionHeading}><div><h2>Available properties</h2><p>{data.total ? `Showing ${data.listings.length} of ${data.total} available listings` : "No available listings in this selection"}</p></div></div>
      {data.listings.length ? <div className={styles.listingsGrid}>{data.listings.map((p) => <ListingCard key={p._id} property={p} />)}</div> : <div className={styles.empty}><Icon name="search_off" /><strong>No matching properties on this page</strong><p>Try widening your search or choosing all property types.</p>{data.page > 1 && <button className={styles.secondary} type="button" onClick={() => onPage(1)}>Go to first page</button>}</div>}
      {data.totalPages > 1 && <div className={styles.pagination}><button className={styles.secondary} type="button" onClick={() => onPage(data.page - 1)} disabled={data.page <= 1}>← Previous</button><span>Page {data.page} of {data.totalPages}</span><button className={styles.secondary} type="button" onClick={() => onPage(data.page + 1)} disabled={data.page >= data.totalPages}>Next →</button></div>}
      {data.pageLimitReached && <p className={styles.smallPrint}>Refine your location to browse beyond the first {data.totalPages * data.pageSize} listings.</p>}
    </section>
  );
}

function LocationAndMap({ data, onArea }) {
  const points = data.mapPoints;
  return <div className={styles.discoveryGrid}>
    <section className={styles.panel} aria-label="Listing distribution">
      <div className={styles.sectionHeading}><div><h2>Property types</h2><p>Distribution of matching listings</p></div></div>
      <div className={styles.bars}>
        {data.distribution.map((row) => (
          <div key={row.type}>
            <div className={styles.barLabel}><span>{propertyTypes[row.type]}</span><strong>{row.count}</strong></div>
            <div className={styles.barTrack}><div style={{ width: `${data.total ? row.count / data.total * 100 : 0}%` }} /></div>
          </div>
        ))}
      </div>
      <div className={styles.areaSection}>
        <h3>Explore listing locations</h3>
        <p>Based on address text in the selected city, not official locality boundaries.</p>
        <div className={styles.chips}>
          <button type="button" aria-pressed={!data.criteria.locality} onClick={() => onArea("")}>All {data.criteria.city}</button>
          {data.areas.map((area) => <button key={area.label} type="button" aria-pressed={area.label.toLowerCase() === data.criteria.locality.toLowerCase()} onClick={() => onArea(area.label)}>{area.label} <span>{area.count}</span></button>)}
        </div>
        {!data.areas.length && <p className={styles.smallPrint}>No address suggestions for this selection. You can still enter a locality above.</p>}
      </div>
    </section>
    <section className={styles.panel} aria-label="Map of matching properties">
      <div className={styles.sectionHeading}><div><h2>Properties on the map</h2><p>{points.length ? `Showing ${points.length} of ${data.mappedTotal} mapped properties` : "No matching properties with saved coordinates"}</p></div><Link href={localityMapHref(data.criteria, points)} className={styles.textLink}>Map search <Icon name="arrow_outward" /></Link></div>
      {points.length ? <div className={styles.map}><ExplorerMap properties={points} /></div> : <div className={styles.mapEmpty}><Icon name="map" /><strong>No map pins for this selection</strong><p>Listings without coordinates remain visible in the property results above.</p></div>}
      <p className={styles.smallPrint}>Pin locations are supplied by listing parties. Verify the exact address before visiting.</p>
    </section>
  </div>;
}

function Comparison({ criteria, areas }) {
  const [left, setLeft] = useState(() => criteria.locality || areas[0]?.label || "");
  const [right, setRight] = useState(() => areas.find((a) => a.label.toLowerCase() !== left.toLowerCase())?.label || "");
  const [request, setRequest] = useState(null);
  const { data, error, loading } = useRequest(request, loadComparison);
  const valid = left.trim() && right.trim() && left.trim().toLowerCase() !== right.trim().toLowerCase();
  return <section className={styles.panel} aria-label="Compare localities">
    <div className={styles.sectionHeading}><div><h2>Compare localities</h2><p>Compare available {purposes[criteria.listingType].toLowerCase()} listings in {criteria.city} with the same property-type filter.</p></div></div>
    <form className={styles.comparisonForm} onSubmit={(e) => { e.preventDefault(); if (valid) setRequest({ filters: criteria, left: left.trim(), right: right.trim() }); }}>
      <label><span>First locality</span><input required maxLength={100} list="nestme-locality-options" placeholder="e.g. Kukatpally" value={left} onChange={(e) => setLeft(e.target.value)} /></label>
      <label><span>Second locality</span><input required maxLength={100} list="nestme-locality-options" placeholder="e.g. Tellapur" value={right} onChange={(e) => setRight(e.target.value)} /></label>
      <datalist id="nestme-locality-options">{areas.map((area) => <option key={area.label} value={area.label} />)}</datalist>
      <button type="submit" className={styles.primary} disabled={!valid || loading}><Icon name="compare_arrows" />{loading ? "Comparing…" : "Compare localities"}</button>
    </form>
    {error && <ErrorNotice message={error} onRetry={() => setRequest({ ...request })} />}
    {loading && <p role="status" className={styles.smallPrint}>Fetching matching listings in both areas…</p>}
    {data && <div className={styles.comparisonGrid}>
      {data.map((area, i) => <article key={i} className={styles.comparisonCard}>
        <h3>{area.criteria.locality}</h3>
        <dl>
          <div><dt>Available listings</dt><dd>{area.total}</dd></div>
          <div><dt>Observed asking prices</dt><dd>{range(area.summary)}</dd></div>
          <div><dt>Usable prices</dt><dd>{area.summary.pricedCount}</dd></div>
          <div><dt>Median asking price</dt><dd>{area.summary.median === null ? "Not available" : formatPrice(area.summary.median)}</dd></div>
        </dl>
        {area.summary.truncated && <p className={styles.smallPrint}>Statistics use the newest {area.summary.count} listings.</p>}
        {!area.total && <p className={styles.smallPrint}>No matching available listings.</p>}
        {!!area.total && area.summary.median === null && <p className={styles.smallPrint}>A median requires at least five valid prices of comparable property types.</p>}
        <Link href={"/locality-insights?" + localityExplorerQuery(area.criteria)} className={styles.textLink}>Explore this locality <Icon name="arrow_outward" /></Link>
      </article>)}
    </div>}
    <p className={styles.smallPrint}>Location matching is based on listing address text. Asking prices and listing counts do not establish which locality is a better purchase.</p>
  </section>;
}

function NearbyAmenities({ criteria }) {
  const location = [criteria.locality, criteria.city, criteria.state, "India"].filter(Boolean).join(", ");
  return <section className={styles.panel}>
    <div className={styles.sectionHeading}><div><h2>Explore nearby amenities</h2><p>Search Google Maps around {criteria.locality || criteria.city}. These links open external map searches.</p></div></div>
    <div className={styles.amenities}>
      {amenities.map(([label, icon]) => <a key={label} target="_blank" rel="noopener noreferrer" href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(label + " in " + location)}><Icon name={icon}/><span>{label}</span><Icon name="arrow_outward"/></a>)}
    </div>
  </section>;
}

function LocalityContent() {
  const params = useSearchParams();
  const [draft, setDraft] = useState(() => initialFilters(params));
  const [request, setRequest] = useState(() => ({ filters: draft, page: 1 }));
  const { data, error, loading } = useRequest(request, loadExplorer);

  function search(filters, page = 1) {
    const clean = { ...filters, city: filters.city.trim(), state: filters.state.trim(), locality: filters.locality.trim() };
    setDraft(clean);
    setRequest({ filters: clean, page });
  }

  return <main className={styles.page}>
    <header className={styles.hero}>
      <div className={styles.container}>
        <Link href="/" className={styles.back}><Icon name="arrow_back" />NestMe home</Link>
        <div className={styles.heroRow}><div><h1>Locality Explorer</h1><p>Find available properties, explore locations and compare actual asking prices.</p></div><Link href="/explore?view=map" className={styles.heroLink}><Icon name="map" /> Map search <Icon name="arrow_outward" /></Link></div>
        <SearchForm value={draft} onChange={setDraft} onSubmit={(e) => { e.preventDefault(); search(draft); }} loading={loading} />
      </div>
    </header>
    <div className={`${styles.container} ${styles.content}`}>
      {error && <ErrorNotice message={error} onRetry={() => setRequest({ ...request })} />}
      {loading && <div className={styles.loading} role="status"><div className={styles.loadingLine}/><div className={styles.loadingGrid}>{[1,2,3].map((n) => <div key={n}/>)}</div><span>Finding current listings…</span></div>}
      {data && <>
        <Overview data={data} />
        <ListingResults data={data} onPage={(page) => search(data.criteria, page)} />
        <LocationAndMap data={data} onArea={(locality) => search({ ...data.criteria, locality })} />
        <Comparison key={JSON.stringify([data.criteria.city, data.criteria.state, data.criteria.locality, data.criteria.listingType, data.criteria.propertyType])} criteria={data.criteria} areas={data.areas} />
        <NearbyAmenities criteria={data.criteria} />
        <p className={styles.source}>{data.source} Updated {new Date(data.asOf).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST.</p>
      </>}
    </div>
  </main>;
}

function LocalityRoute() {
  const params = useSearchParams();
  return <LocalityContent key={params.toString()} />;
}

export default function LocalityPage() {
  return <Suspense fallback={<div className={styles.routeLoading} role="status">Loading locality explorer…</div>}><LocalityRoute /></Suspense>;
}

"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import CompareButton from "@/components/discovery/CompareButton";
import { useAuth } from "@/hooks/useAuth";
import { useGetPropertiesQuery } from "@/store/services/PropertiesApi";
import { parsePriceLabel } from "@/lib/propertyValidation";
import styles from "./home.module.css";

const purposes = [
  { value: "sale", label: "Buy" },
  { value: "rent", label: "Rent" },
  { value: "lease", label: "Lease" },
];
const types = [
  { type: "apartment", label: "Apartments", image: "/icons/residential.png", copy: "Modern city living" },
  { type: "villa", label: "Villas", image: "/icons/villa2.png", copy: "Space and privacy" },
  { type: "plot", label: "Plots", image: "/icons/plotting.png", copy: "Build your own future" },
  { type: "commercial", label: "Commercial", image: "/icons/buildings.png", copy: "Spaces for your business" },
];
const tools = [
  { icon: "map", title: "Explore on the map", copy: "Draw a search area, see asking prices and discover properties near your preferred neighbourhood.", href: "/explore", action: "Open map" },
  { icon: "compare_arrows", title: "Compare properties", copy: "Review prices, space, specifications and amenities side by side before deciding.", href: "/compare", action: "Start comparing" },
  { icon: "monitoring", title: "Locality insights", copy: "Understand available listings and asking-price statistics where sufficient data exists.", href: "/locality-insights", action: "View insights" },
  { icon: "notifications_active", title: "Saved searches & alerts", copy: "Keep your preferences in one place and opt in to matching-property and price-drop alerts.", href: "/saved-searches", action: "Manage searches" },
  { icon: "favorite", title: "Property shortlists", copy: "Organise your favourites into collections and share a read-only link with family.", href: "/shortlists", action: "Create a shortlist" },
  { icon: "event_available", title: "Plan a property visit", copy: "Request an inspection and manage confirmed appointments with the listing owner or agent.", href: "/site-visits", action: "View site visits" },
];
const faqs = [
  ["How do I find a property on NestMe?", "Choose Buy, Rent or Lease, enter a city, locality or project, and search. You can narrow results using property types and budget filters or explore listings on the map."],
  ["Can I compare properties before contacting an agent?", "Yes. Add up to four properties to your comparison and review their specifications, amenities and asking prices together."],
  ["How do property visits work?", "Open a listing to request a preferred visit slot. The owner or agent can confirm, decline or reschedule it. A request is not a confirmed appointment."],
  ["Can I list my own property?", "Yes. Sign in to create a listing with photographs, a price, accurate location and property details. Listings are reviewed before appearing in public discovery."],
  ["Are listing prices the final sale prices?", "No. Listed prices are asking prices supplied by the listing party. Confirm the price, legal documents, availability and any applicable charges independently before committing."],
];
const listingFilters = [
  { value: "", label: "All listings" },
  ...purposes,
];
function Icon({ name, className = "" }) {
  return <span aria-hidden="true" className={`material-symbols-outlined ${styles.icon} ${className}`}>{name}</span>;
}
function propertyHref(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (String(value ?? "").trim()) params.set(key, String(value).trim());
  });
  return `/properties${params.size ? `?${params}` : ""}`;
}
function displayPrice(property) {
  const n = Number(property.priceValue);
  const parsed = parsePriceLabel(property.priceLabel);
  if (!Number.isFinite(n) || n <= 0 || (parsed !== null && Math.abs(n - parsed) > 0.01)) return "Confirm price";
  const fmt = x => x.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return n >= 10000000 ? `₹${fmt(n / 10000000)} Cr` : n >= 100000 ? `₹${fmt(n / 100000)} L` : `₹${fmt(n)}`;
}
function SectionHeading({ eyebrow, title, copy, href, action }) {
  return <div className={styles.sectionHeading}>
    <div><p className={styles.eyebrow}>{eyebrow}</p><h2>{title}</h2>{copy && <p className={styles.muted}>{copy}</p>}</div>
    {href && <Link href={href} className={styles.textLink}>{action}<Icon name="arrow_forward" /></Link>}
  </div>;
}
function Hero() {
  const router = useRouter();
  const [purpose, setPurpose] = useState("sale");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  function submit(event) {
    event.preventDefault();
    router.push(propertyHref({ q, listingType: purpose, propertyType: type }));
  }
  return <section className={styles.hero} aria-labelledby="hero-heading">
    <div className={`${styles.container} ${styles.heroGrid}`}>
      <div className={styles.heroCopy}>
        <div className={styles.heroTag}><span /> REAL ESTATE, MADE SIMPLER</div>
        <h1 id="hero-heading">Find a place<br className={styles.desktopBreak} /> to call <em>your own.</em></h1>
        <p className={styles.heroDescription}>Discover homes, investment opportunities and commercial spaces. Search with confidence, compare your options and take the next step with NestMe.</p>
        <form className={styles.searchPanel} onSubmit={submit}>
          <div className={styles.searchTabs} role="group" aria-label="Listing purpose">
            {purposes.map(item => <button type="button" key={item.value} aria-pressed={purpose === item.value} onClick={() => setPurpose(item.value)} className={purpose === item.value ? styles.activeTab : ""}>{item.label}</button>)}
          </div>
          <div className={styles.searchFields}>
            <label className={styles.locationField}><Icon name="location_on" /><span><span className={styles.fieldLabel}>Location</span><input value={q} maxLength={100} onChange={event => setQ(event.target.value)} placeholder="City, locality or project" aria-label="City, locality or project" /></span></label>
            <label className={styles.typeField}><span className={styles.fieldLabel}>Property type</span><select value={type} onChange={event => setType(event.target.value)}><option value="">Any type</option>{types.map(item => <option key={item.type} value={item.type}>{item.label}</option>)}</select></label>
            <button type="submit" className={styles.primary}><Icon name="search" /> Search</button>
          </div>
        </form>
        <div className={styles.heroLinks}><Link href="/explore"><Icon name="map" /> Explore on map <Icon name="arrow_outward" /></Link><Link href="/locality-insights">Locality insights <Icon name="arrow_outward" /></Link></div>
      </div>
      <div className={styles.heroVisual}>
        <div className={styles.heroPhoto}><Image src="/search/e1.jpg" alt="Modern apartment building exterior, illustrative" fill priority sizes="(max-width: 900px) 100vw, 45vw" className={styles.cover} /><div className={styles.photoShade} /></div>
        <div className={styles.photoLabel}><span>01 / DISCOVER</span><span>Find your next address.</span></div>
        <div className={styles.floatCard}><span className={styles.floatIcon}><Icon name="travel_explore" /></span><div><strong>Search beyond the list</strong><small>Explore locations on an interactive map</small></div><Link href="/explore" aria-label="Open interactive map"><Icon name="arrow_outward" /></Link></div>
      </div>
    </div>
  </section>;
}
function PropertyCard({ property }) {
  const [failed, setFailed] = useState(false);
  const image = !failed && property.images?.[0]?.url;
  const typeLabel = types.find(t => t.type === property.propertyType)?.label || property.propertyType;
  const label = purposes.find(t => t.value === property.listingType)?.label || "Listing";
  return <article className={styles.propertyCard}>
    <Link href={`/properties/${property._id}`} className={styles.cardPhoto}>
      {image ? <Image src={image} alt={property.title || "Property"} width={640} height={400} unoptimized loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <div className={styles.noPhoto}><Icon name="home_work" /><span>Photo unavailable</span></div>}
      <span className={styles.listingBadge}>{label}</span>
      <span className={styles.photoArrow}><Icon name="arrow_outward" /></span>
    </Link>
    <div className={styles.cardBody}>
      <div className={styles.price}>{displayPrice(property)}</div>
      <Link href={`/properties/${property._id}`} className={styles.propertyTitle}>{property.title || "Property listing"}</Link>
      <p className={styles.address}><Icon name="location_on" />{[property.address, property.city, property.state].filter(Boolean).join(", ") || "Location not provided"}</p>
      <div className={styles.specs}>
        {Number(property.beds) > 0 && <span><Icon name="bed" />{property.beds} beds</span>}
        {Number(property.baths) > 0 && <span><Icon name="bathtub" />{property.baths} baths</span>}
        {Number(property.areaSqFt) > 0 && <span><Icon name="square_foot" />{Number(property.areaSqFt).toLocaleString("en-IN")} sqft</span>}
        {typeLabel && <span className={styles.typeLabel}>{typeLabel}</span>}
      </div>
      <div className={styles.cardActions}><CompareButton id={property._id} /></div>
    </div>
  </article>;
}
function Listings() {
  const [listingType, setListingType] = useState("");
  const [sort, setSort] = useState("latest");
  const { currentData, isFetching, isError, refetch } = useGetPropertiesQuery({ page: 1, limit: 8, listingType, sort });
  const listings = (currentData?.properties || []).filter(p => p.approvalStatus === "approved" && p.listingStatus === "available");
  return <section className={`${styles.container} ${styles.section}`} id="listings">
    <SectionHeading eyebrow="THE PROPERTY COLLECTION" title="Discover your next property" copy="Explore available listings from across NestMe." href={propertyHref({ listingType, sort })} action="View all properties" />
    <div className={styles.filterBar}>
      <div className={styles.filterTabs} role="group" aria-label="Filter listings">{listingFilters.map(item => <button type="button" key={item.value} aria-pressed={listingType === item.value} onClick={() => setListingType(item.value)} className={listingType === item.value ? styles.filterActive : ""}>{item.label}</button>)}</div>
      <label className={styles.sortLabel}>Sort by <select value={sort} onChange={e => setSort(e.target.value)}><option value="latest">Newest</option><option value="priceLow">Price: low to high</option><option value="priceHigh">Price: high to low</option></select></label>
    </div>
    {isFetching && !currentData ? <div className={styles.propertyGrid} role="status" aria-label="Loading properties">{Array.from({ length: 4 }, (_, i) => <div key={i} className={styles.skeleton} />)}</div>
      : isError ? <div className={styles.empty} role="alert"><Icon name="cloud_off" /><h3>Listings could not be loaded</h3><p>Check your connection and try again.</p><button type="button" onClick={refetch} className={styles.secondary}>Try again</button></div>
      : listings.length ? <div className={styles.propertyGrid} aria-busy={isFetching}>{listings.map(p => <PropertyCard key={p._id} property={p} />)}</div>
      : <div className={styles.empty}><Icon name="search_off" /><h3>No available properties in this selection</h3><p>Try another listing purpose or explore the full property catalogue.</p><Link href="/properties" className={styles.secondary}>Browse all properties</Link></div>}
  </section>;
}
function Neighbourhoods() {
  const [state, setState] = useState({ loading: true, error: false, locations: [] });
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/properties/locations", { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error("Location request failed"); return response.json(); })
      .then(data => { if (!controller.signal.aborted) setState({ loading: false, error: false, locations: Array.isArray(data.locations) ? data.locations.filter(l => !l.address && l.city).slice(0, 6) : [] }); })
      .catch(() => { if (!controller.signal.aborted) setState({ loading: false, error: true, locations: [] }); });
    return () => controller.abort();
  }, []);
  return <section className={styles.neighbourhoodBand}><div className={`${styles.container} ${styles.neighbourhoodGrid}`}>
    <div><p className={styles.eyebrow}>LOCATION MATTERS</p><h2>Find the neighbourhood<br /> that feels like home.</h2><p className={styles.muted}>Explore cities with mapped NestMe listings. Get a better sense of available homes, asking prices and your options before you decide.</p><Link href="/explore" className={styles.primary}>Explore the map <Icon name="arrow_forward" /></Link></div>
    <div className={styles.cityList}>
      {state.loading ? <p role="status" className={styles.muted}>Loading listing locations…</p> : state.locations.length ? state.locations.map(l => <Link key={`${l.city}:${l.state}`} href={propertyHref({ city: l.city })} className={styles.cityCard}><span className={styles.cityIcon}><Icon name="location_city" /></span><span><strong>{l.city}</strong><small>{l.state} · {l.count} mapped {l.count === 1 ? "listing" : "listings"}</small></span><Icon name="arrow_outward" /></Link>) : <div className={styles.cityCard}><span className={styles.cityIcon}><Icon name="map" /></span><span><strong>{state.error ? "Location suggestions unavailable" : "Discover available locations"}</strong><small>Use the map or property search to browse listings.</small></span></div>}
      <Link href="/locality-insights" className={styles.textLink}>Explore locality insights <Icon name="arrow_forward" /></Link>
    </div>
  </div></section>;
}
function OwnerSection() {
  const { user, isLoading } = useAuth();
  const agent = user?.role === "agent";
  return <section className={`${styles.container} ${styles.section}`}><div className={styles.ownerPanel}>
    <div className={styles.ownerIntro}><p className={styles.eyebrow}>FOR OWNERS & REAL ESTATE PROFESSIONALS</p><h2>Your property.<br /> Your next opportunity.</h2><p>Bring your listings, enquiries and property visits together in one place with NestMe.</p></div>
    <div className={styles.ownerCards}>
      <article><Icon name="real_estate_agent" /><h3>Property owners</h3><p>Showcase your property with photos, a precise map location and clear details. Manage enquiries and visit requests.</p><Link className={styles.lightButton} href={user ? "/add-property" : "/login"}>{isLoading ? "Get started" : user ? "Post your property" : "Sign in to post"}<Icon name="arrow_forward" /></Link></article>
      <article><Icon name="business_center" /><h3>Agents & professionals</h3><p>Manage multiple listings, track leads and organise client appointments using your agent workspace.</p><Link className={styles.lightButton} href={agent && user.agentProfileId ? `/agents/${user.agentProfileId}/dashboard` : user ? "/subscribe" : "/login"}>{agent && user.agentProfileId ? "Agent dashboard" : "Explore agent options"}<Icon name="arrow_forward" /></Link></article>
    </div>
  </div></section>;
}

export default function HomePage() {
  return <div className={styles.shell}>
    <Header />
    <main className={styles.main}>
      <nav className={styles.quickNav} aria-label="Property discovery"><div className={styles.container}><Link href="/properties?listingType=sale">Buy</Link><Link href="/properties?listingType=rent">Rent</Link><Link href="/properties?listingType=lease">Lease</Link><Link href="/explore">Map search</Link><Link href="/locality-insights">Locality insights</Link><Link href="/add-property" className={styles.navPost}><Icon name="add_circle" /> List a property</Link></div></nav>
      <Hero />
      <div className={styles.valueStrip}><div className={styles.container}>
        {[
          ["fact_check", "Reviewed listings", "Listings go through approval"],
          ["location_on", "Location-led discovery", "See mapped property locations"],
          ["compare_arrows", "Informed decisions", "Compare before you decide"],
        ].map(([icon, title, text]) => <div key={title}><Icon name={icon} /><span><strong>{title}</strong><small>{text}</small></span></div>)}
      </div></div>
      <section className={`${styles.container} ${styles.section}`}>
        <SectionHeading eyebrow="FIND YOUR SPACE" title="What are you looking for?" copy="Choose the kind of property that fits your plans." />
        <div className={styles.typeGrid}>{types.map(item => <Link key={item.type} href={propertyHref({ propertyType: item.type })} className={styles.category}><span className={styles.categoryImage}><Image src={item.image} alt="" width={48} height={48} /></span><span><strong>{item.label}</strong><small>{item.copy}</small></span><Icon name="arrow_outward" /></Link>)}</div>
      </section>
      <Listings />
      <Neighbourhoods />
      <section className={`${styles.container} ${styles.section}`}>
        <SectionHeading eyebrow="A SMARTER WAY TO SEARCH" title="Everything you need to move forward" copy="From finding a property to planning your visit, keep every step connected." />
        <div className={styles.toolGrid}>{tools.map(item => <Link key={item.href} className={styles.toolCard} href={item.href}><span className={styles.toolIcon}><Icon name={item.icon} /></span><h3>{item.title}</h3><p>{item.copy}</p><span className={styles.toolAction}>{item.action}<Icon name="arrow_forward" /></span></Link>)}</div>
      </section>
      <section className={`${styles.container} ${styles.section} ${styles.stepsSection}`}>
        <SectionHeading eyebrow="YOUR PROPERTY JOURNEY" title="Three steps to your next address" />
        <div className={styles.steps}>{[
          ["01", "Find", "Search by city, locality, budget or property type."],
          ["02", "Shortlist", "Compare your options and save the properties you like."],
          ["03", "Connect", "Contact the listing party or request a property visit."],
        ].map(([number, title, text]) => <article key={number}><span>{number}</span><h3>{title}</h3><p>{text}</p></article>)}</div>
      </section>
      <OwnerSection />
      <section className={`${styles.container} ${styles.section} ${styles.faqSection}`}>
        <div><p className={styles.eyebrow}>GOOD TO KNOW</p><h2>Questions before<br /> you get started?</h2><p className={styles.muted}>A little guidance for your next property decision.</p><Link href="/about" className={styles.textLink}>About NestMe <Icon name="arrow_forward" /></Link></div>
        <div className={styles.faqList}>{faqs.map(([question, answer]) => <details key={question}><summary>{question}<Icon name="expand_more" /></summary><p>{answer}</p></details>)}</div>
      </section>
      <section className={styles.finalCta}><div className={styles.container}><div><h2>Your next address starts here.</h2><p>Discover a place that fits the way you want to live.</p></div><Link className={styles.lightButton} href="/properties">Find properties <Icon name="arrow_forward" /></Link></div></section>
    </main>
    <Footer />
    <BottomNav />
  </div>;
}

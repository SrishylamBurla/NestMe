"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import ListingImage from "@/components/ListingImage";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CompareButton from "@/components/discovery/CompareButton";
import { useAuth } from "@/hooks/useAuth";
import { useGetExplorePropertiesQuery, useGetListingAccessQuery } from "@/store/services/PropertiesApi";
import { parsePriceLabel } from "@/lib/propertyValidation";
import { homeListingActions } from "@/lib/homeDiscovery";
import styles from "./home.module.css";

const purposes = [
  { value: "sale", label: "Buy" },
  { value: "rent", label: "Rent" },
  { value: "lease", label: "Lease" },
];
const types = [
  { type: "apartment", label: "Apartments", image: "/icons/residential.png" },
  { type: "villa", label: "Villas", image: "/icons/villa2.png" },
  { type: "plot", label: "Plots", image: "/icons/plotting.png" },
  { type: "commercial", label: "Commercial", image: "/icons/buildings.png" },
];
const tools = [
  { icon: "compare_arrows", title: "Compare properties", copy: "Review prices, space, specifications and amenities side by side before deciding.", href: "/compare", action: "Start comparing" },
  { icon: "notifications_active", title: "Saved searches & alerts", copy: "Keep your preferences in one place and opt in to matching-property and price-drop alerts.", href: "/saved-searches", action: "Manage searches" },
  { icon: "favorite", title: "Property shortlists", copy: "Organise your favourites into collections and share a read-only link with family.", href: "/shortlists", action: "Create a shortlist" },
  { icon: "event_available", title: "Plan a property visit", copy: "Request an inspection and manage confirmed appointments with the listing owner or agent.", href: "/site-visits", action: "View site visits" },
];
const faqs = [
  ["How do I find a property on NestMe?", "Choose your listing purpose, enter a city, locality or project, and search. You can narrow results by property type or budget."],
  ["Can I compare properties before contacting an agent?", "Yes. Add up to four properties to your comparison and review their specifications, amenities and asking prices together."],
  ["How do property visits work?", "Open a listing to request a preferred visit slot. The owner or agent can confirm, decline or reschedule it. A request is not a confirmed appointment."],
  ["Can I list my own property?", "Yes. Your standard account includes one free property listing. Pending and approved listings both count toward the limit. Every new listing is subject to review."],
  ["What if I want to list more than one property?", "Subscribe to NestMe Agent for unlimited property listings while your subscription is active, plus a dedicated dashboard to manage listings, leads, enquiries and visits. Browsing properties does not require a subscription."],
  ["Are listing prices the final sale prices?", "No. Listed prices are asking prices supplied by the listing party. Confirm the price, legal documents, availability and any applicable charges independently before committing."],
];
function Icon({ name, className = "" }) {
  return <span aria-hidden="true" className={`material-symbols-outlined ${styles.icon} ${className}`}>{name}</span>;
}
function propertyHref(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (String(value ?? "").trim()) params.set(key, String(value).trim());
  });
  return `/explore${params.size ? `?${params}` : ""}`;
}
function displayPrice(property) {
  const n = Number(property.priceValue);
  const parsed = parsePriceLabel(property.priceLabel);
  if (!Number.isFinite(n) || n <= 0 || (parsed !== null && Math.abs(n - parsed) > 0.01)) return "Confirm price";
  const fmt = x => x.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return n >= 10000000 ? `₹${fmt(n / 10000000)} Cr` : n >= 100000 ? `₹${fmt(n / 100000)} L` : `₹${fmt(n)}`;
}
function SectionHeading({ title, href, action }) {
  return <div className={styles.sectionHeading}>
    <h2>{title}</h2>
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
        <h1 id="hero-heading">Find a place<br className={styles.desktopBreak} /> that <em>fits your life.</em></h1>
        <p className={styles.heroDescription}>Buy a home, find a rental or discover your next investment. Search homes, land and commercial spaces across India.</p>
        <form className={styles.searchPanel} onSubmit={submit}>
          <div className={styles.searchTabs} role="group" aria-label="Listing purpose">
            {purposes.map(item => <button type="button" key={item.value} aria-pressed={purpose === item.value} onClick={() => setPurpose(item.value)} className={purpose === item.value ? styles.activeTab : ""}>{item.label}</button>)}
          </div>
          <div className={styles.heroCategories} role="group" aria-label="Property type">
            <span className={styles.categoryFieldLabel}>Property type</span>
            <div className={styles.heroCategoryGrid}>
              {[{type:"",label:"All types"},...types].map(item=><button key={item.type} type="button" className={`${styles.heroCategory} ${type===item.type?styles.heroCategoryActive:""}`} aria-pressed={type===item.type} onClick={()=>setType(item.type)}>
                {item.image?<Image src={item.image} alt="" width={30} height={30}/>:<Icon name="home_work"/>}
                <span>{item.label}</span>
                {type===item.type&&<span className={styles.categoryCheck}><Icon name="check_circle"/></span>}
              </button>)}
            </div>
          </div>
          <div className={`${styles.searchFields} ${styles.categorySearchFields}`}>
            <label className={styles.locationField}><Icon name="location_on" /><span><span className={styles.fieldLabel}>Location</span><input value={q} maxLength={100} onChange={event => setQ(event.target.value)} placeholder="City, locality or project" aria-label="City, locality or project" /></span></label>
            <button type="submit" className={styles.primary}><Icon name="search" /> Search</button>
          </div>
        </form>
      </div>
      <div className={styles.heroVisual}>
        <div className={styles.heroPhoto}><picture><source media="(max-width: 780px)" srcSet="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" /><Image src="/search/e1.jpg" alt="Modern apartment building exterior, illustrative" fill loading="eager" fetchPriority="high" sizes="(min-width: 1460px) 640px, 44vw" className={styles.cover} /></picture><div className={styles.photoShade} /></div>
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
    <Link prefetch={false} href={`/properties/${property._id}`} className={styles.cardPhoto}>
      {image ? <ListingImage src={image} alt={property.title || "Property"} width={640} height={400} sizes="(max-width: 520px) 94vw, (max-width: 850px) 48vw, (max-width: 1100px) 32vw, (max-width: 1460px) 24vw, 350px" loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <div className={styles.noPhoto}><Icon name="home_work" /><span>Photo unavailable</span></div>}
      <span className={styles.listingBadge}>{label}</span>
      <span className={styles.photoArrow}><Icon name="arrow_outward" /></span>
    </Link>
    <div className={styles.cardBody}>
      <div className={styles.price}>{displayPrice(property)}</div>
      <Link prefetch={false} href={`/properties/${property._id}`} className={styles.propertyTitle}>{property.title || "Property listing"}</Link>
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
function PropertyCarousel({ listings }) {
  const track=useRef(null);
  const [edges,setEdges]=useState({previous:false,next:false});
  useEffect(()=>{
    const element=track.current;
    if(!element)return;
    let frame;
    const measure=()=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const next={previous:element.scrollLeft>2,next:element.scrollLeft+element.clientWidth<element.scrollWidth-2};
        setEdges(old=>old.previous===next.previous&&old.next===next.next?old:next);
      });
    };
    measure();
    element.addEventListener("scroll",measure,{passive:true});
    window.addEventListener("resize",measure);
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
    observer?.observe(element);
    return()=>{cancelAnimationFrame(frame);element.removeEventListener("scroll",measure);window.removeEventListener("resize",measure);observer?.disconnect();};
  },[listings.length]);
  function move(direction) {
    const element=track.current;
    if(!element)return;
    const card=element.firstElementChild;
    const gap=parseFloat(getComputedStyle(element).columnGap)||0;
    const amount=card?card.getBoundingClientRect().width+gap:element.clientWidth;
    element.scrollBy({left:direction*amount,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  }
  return <div className={styles.carousel} aria-roledescription="carousel" aria-label="Latest properties">
    <div className={styles.carouselToolbar}>
      <span className={styles.carouselCount}>{listings.length} recent {listings.length===1?"listing":"listings"}</span>
      <div className={styles.carouselArrows}>
        <button type="button" aria-label="Previous property" aria-controls="latest-property-track" disabled={!edges.previous} onClick={()=>move(-1)}><Icon name="chevron_left"/></button>
        <button type="button" aria-label="Next property" aria-controls="latest-property-track" disabled={!edges.next} onClick={()=>move(1)}><Icon name="chevron_right"/></button>
      </div>
    </div>
    <div id="latest-property-track" ref={track} className={styles.carouselTrack} tabIndex={0} aria-label="Scrollable latest property listings">
      {listings.map(p=><PropertyCard key={p._id} property={p}/>)}
    </div>
  </div>;
}
function Listings({ listings, isFetching, isError, refetch }) {
  return <section className={`${styles.container} ${styles.section} ${styles.latestSection}`} id="listings">
    <SectionHeading title="Latest properties" href="/explore" action="View all properties" />
    {isFetching && !listings.length ? <div className={styles.propertyGrid} role="status" aria-label="Loading properties">{Array.from({ length: 4 }, (_, i) => <div key={i} className={styles.skeleton} />)}</div>
      : isError ? <div className={styles.empty} role="alert"><Icon name="cloud_off" /><h3>Listings could not be loaded</h3><p>Check your connection and try again.</p><button type="button" onClick={refetch} className={styles.secondary}>Try again</button></div>
      : listings.length ? <PropertyCarousel listings={listings} />
      : <div className={styles.empty}><Icon name="search_off" /><h3>No available properties yet</h3><p>Check the full property catalogue for new listings.</p><Link href="/explore" className={styles.secondary}>Browse properties</Link></div>}
  </section>;
}
function Neighbourhoods() {
  const section = useRef(null);
  const [state, setState] = useState({ loading: true, error: false, locations: [] });
  useEffect(() => {
    const controller = new AbortController();
    const load = () => fetch("/api/properties/locations", { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error("Location request failed"); return response.json(); })
      .then(data => { if (!controller.signal.aborted) setState({ loading: false, error: false, locations: Array.isArray(data.locations) ? data.locations.filter(l => !l.address && l.city).slice(0, 6) : [] }); })
      .catch(() => { if (!controller.signal.aborted) setState({ loading: false, error: true, locations: [] }); });
    if (!section.current || typeof IntersectionObserver === "undefined") {
      load();
      return () => controller.abort();
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || controller.signal.aborted) return;
      observer.disconnect();
      load();
    }, { rootMargin: "400px" });
    observer.observe(section.current);
    return () => { observer.disconnect(); controller.abort(); };
  }, []);
  return <section ref={section} className={styles.neighbourhoodBand}><div className={`${styles.container} ${styles.neighbourhoodGrid}`}>
    <div><h2>Get to know the neighbourhood.</h2><p className={styles.muted}>Browse by city and explore local asking prices, nearby amenities and available properties.</p><Link href="/locality-insights" className={styles.primary}>Explore localities <Icon name="arrow_forward" /></Link></div>
    <div className={styles.cityList}>
      {state.loading ? <p role="status" className={styles.muted}>Loading listing locations…</p> : state.locations.length ? state.locations.map(l => <Link key={`${l.city}:${l.state}`} href={propertyHref({ city: l.city })} className={styles.cityCard}><span className={styles.cityIcon}><Icon name="location_city" /></span><span><strong>{l.city}</strong><small>{l.state} · {l.count} mapped {l.count === 1 ? "listing" : "listings"}</small></span><Icon name="arrow_outward" /></Link>) : <div className={styles.cityCard}><span className={styles.cityIcon}><Icon name="map" /></span><span><strong>{state.error ? "Location suggestions unavailable" : "Discover available locations"}</strong><small>Browse the property catalogue to explore available locations.</small></span></div>}
      <Link href="/explore" className={styles.textLink}>Browse all locations <Icon name="arrow_forward" /></Link>
    </div>
  </div></section>;
}
function ListingOptions({ user }) {
  const { currentData: access, isFetching, isError, refetch } = useGetListingAccessQuery(user?._id, {
    skip: !user?._id,
    refetchOnMountOrArgChange: true,
  });
  const { owner, agent } = homeListingActions(user, access);
  const role = access?.role || user?.role;
  const subscriber = role === "agent";
  const standard = role === "user";
  const allowanceKnown = standard && access && !isError && !isFetching;
  return <section className={`${styles.container} ${styles.listingOptionsSection}`} id="listing-options" aria-labelledby="listing-options-heading">
    <div className={styles.sectionHeading}>
      <div>
        <h2 id="listing-options-heading">Have a property to list?</h2>
        <p className={styles.muted}>Whether you are an owner or manage a property portfolio, choose the account that fits your needs.</p>
      </div>
    </div>
    <div className={styles.listingOptionGrid}>
      <article className={styles.standardOption}>
        <div className={styles.optionTop}><span className={styles.optionIcon}><Icon name="home_work" /></span><div><h3>Standard account</h3><span className={styles.optionSubtitle}>For individual property listings</span></div></div>
        <div className={styles.optionLimit}><strong>1 free</strong><span>property listing</span></div>
        <p>Sell, rent or lease your property. An active subscription is required to add more than one listing.</p>
        <ul className={styles.optionFeatures}>
          <li><Icon name="check_circle" /> Publish a listing after approval</li>
          <li><Icon name="check_circle" /> Manage your listing and receive enquiries</li>
          <li><Icon name="check_circle" /> Add photos, amenities and map location</li>
        </ul>
        {standard && <div className={styles.allowanceBox} aria-live="polite">
          {isError ? <><span>Listing allowance unavailable.</span><button type="button" onClick={refetch}>Retry</button></> : allowanceKnown ? <><strong>{access.canPost ? "Your free listing is available" : "Your free listing limit is reached"}</strong><span>{Math.min(access.count,1)} of 1 free listing used{access.canPost ? "" : " · Subscribe for more listings"}</span><div className={styles.allowanceTrack}><span style={{width: access.canPost ? "0%" : "100%"}} /></div></> : <span>Checking your listing allowance…</span>}
        </div>}
        {subscriber ? <p className={styles.optionStatus}>Your active subscription already includes unlimited listings.</p> : <Link href={owner.href} className={styles.optionButton}>{owner.label}<Icon name="arrow_forward" /></Link>}
      </article>
      <article className={styles.professionalOption} id="agents">
        <div className={styles.optionTop}><span className={styles.optionIcon}><Icon name="real_estate_agent" /></span><div><h3>NestMe Agent</h3><span className={styles.optionSubtitle}>{subscriber ? "Your subscribed workspace" : "For growing property portfolios"}</span></div></div>
        <div className={styles.optionLimit}><strong>Unlimited</strong><span>property listings</span></div>
        <p>{subscriber ? "Manage your portfolio and track your NestMe activity from your dedicated agent dashboard." : "Unlock unlimited listings with an active subscription and a dedicated agent dashboard for your NestMe activity."}</p>
        <div className={styles.dashboardFeatures}>
          {[["inventory_2","Property portfolio"],["groups","Leads & enquiries"],["analytics","Listing performance"],["event_available","Property visits"]].map(([icon,label])=><div key={label}><Icon name={icon}/><span>{label}</span></div>)}
        </div>
        {subscriber && !isError && access?.role === "agent" && <p className={styles.subscribedStatus}><Icon name="check_circle" /> Active subscription · {access.count} {access.count === 1 ? "listing" : "listings"} in your portfolio</p>}
        <Link href={agent.href} className={styles.optionButton}>{agent.label}<Icon name="arrow_forward" /></Link>
        {subscriber && <div className={styles.agentPlanLinks}><Link href="/add-property" className={styles.managePlan}>List another property <Icon name="add_circle" /></Link><Link href="/subscribe" className={styles.managePlan}>Manage subscription <Icon name="arrow_outward" /></Link></div>}
      </article>
    </div>
    <p className={styles.optionNote}>All listings are subject to NestMe approval. Buying, searching for rentals and exploring properties remain available without a subscription.</p>
  </section>;
}

export default function HomePage() {
  const { user } = useAuth();
  const { currentData, isFetching, isError, refetch } = useGetExplorePropertiesQuery({ page: 1, sort: "latest" });
  const listings = currentData?.properties || [];
  return <div className={styles.shell}>
    <Header />
    <main className={styles.main}>
      <nav className={styles.quickNav} aria-label="Property discovery"><div className={styles.container}>
        <Link href="/explore"><Icon name="home_work" /> Explore properties</Link>
        <Link href="/locality-insights" aria-label="Locality Explorer"><Icon name="location_on" /> Localities</Link>
        <Link href="/add-property" className={styles.navPost}><Icon name="add_circle" /> List property</Link>
      </div></nav>
      <Hero />
      <Listings listings={listings} isFetching={isFetching} isError={isError} refetch={refetch} />
      <section className={`${styles.container} ${styles.investmentSection}`} aria-labelledby="investment-heading">
        <div className={styles.investmentCard}>
          <div className={styles.investmentIcon}><Icon name="query_stats" /></div>
          <div className={styles.investmentCopy}><h2 id="investment-heading">Buying to earn rental income?</h2><p>Use the AI Rental Finder to discover properties for sale and review available rental asking-price evidence.</p></div>
          <Link href="/rental-finder" className={styles.secondary}>Find investment properties <Icon name="arrow_forward" /></Link>
        </div>
      </section>
      <Neighbourhoods />
      <section className={`${styles.container} ${styles.section}`}>
        <SectionHeading title="Property search tools" />
        <div className={styles.toolGrid}>{tools.map(item => <Link key={item.href} className={styles.toolCard} href={item.href}><span className={styles.toolIcon}><Icon name={item.icon} /></span><h3>{item.title}</h3><p>{item.copy}</p><span className={styles.toolAction}>{item.action}<Icon name="arrow_forward" /></span></Link>)}</div>
      </section>
      <ListingOptions user={user} />
      <section className={`${styles.container} ${styles.section} ${styles.faqSection}`}>
        <div><h2>Frequently asked questions</h2><Link href="/about" className={styles.textLink}>About NestMe <Icon name="arrow_forward" /></Link></div>
        <div className={styles.faqList}>{faqs.map(([question, answer]) => <details key={question}><summary>{question}<Icon name="expand_more" /></summary><p>{answer}</p></details>)}</div>
      </section>
    </main>
    <Footer compactHome />

  </div>;
}

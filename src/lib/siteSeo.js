import { parsePriceLabel } from "./propertyValidation.js";

export const publicPaths = {
  "/": [
    "Buy, rent or lease properties in India",
    "Explore apartments, villas, plots and commercial properties across India. Compare listings and arrange a visit with an owner or agent.",
  ],
  "/explore": [
    "Explore properties for sale, rent and lease",
    "Search by city, locality, budget and property type. Compare homes, plots and commercial spaces in list and map views.",
  ],
  "/about": [
    "About NestMe",
    "Learn how NestMe connects people looking for homes and commercial spaces with property owners and agents.",
  ],
  "/privacy-policy": [
    "Privacy policy",
    "Learn how NestMe handles account, listing and search information and how to contact support.",
  ],
  "/locality-insights": [
    "Locality and city insights",
    "Explore local asking prices for apartments, villas, land and commercial property using available NestMe listings.",
  ],
  "/rental-finder": [
    "Rental income property finder",
    "Compare properties for sale with nearby rental listings and review estimated gross yields where comparable rents are available.",
  ],
};
export const liveFilter = {
  approvalStatus: "approved",
  listingStatus: "available",
};
export const pageSize = 10000;
export function origin(
  value = process.env.NESTME_SITE_URL || "https://www.nestme.in",
) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("NESTME_SITE_URL must be an HTTPS origin");
  return url.origin;
}
export function canIndex() {
  return (
    process.env.NESTME_NOINDEX !== "true" &&
    (process.env.VERCEL_ENV
      ? process.env.VERCEL_ENV === "production"
      : process.env.NODE_ENV === "production")
  );
}
export function seo(path, content = publicPaths[path], image = null) {
  const [heading, description] = content;
  const url = origin() + path;
  const title = heading + " | NestMe";
  const photo = image || origin() + "/search/e1.jpg";
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: canIndex(), follow: canIndex() },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "NestMe",
      title,
      description,
      url,
      images: [{ url: photo, alt: image ? heading : "NestMe property search" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [photo],
    },
  };
}
function clean(value, limit = 70) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}
export function publicSummary(p) {
  if (p?.approvalStatus !== "approved" || p.listingStatus !== "available")
    return null;
  const city = [clean(p.city, 45), clean(p.state, 40)]
    .filter(Boolean)
    .join(", ");
  const kind =
    {
      villa: "Villa",
      apartment: "Apartment",
      plot: "Plot",
      commercial: "Commercial space",
    }[p.propertyType] || "Property";
  const purpose =
    { sale: "for sale", rent: "for rent", lease: "for lease" }[p.listingType] ||
    "";
  const title = clean(p.title) || kind;
  const heading = [
    title,
    [kind, purpose, city && "in " + city].filter(Boolean).join(" "),
  ].join(" · ");
  const parsed = parsePriceLabel(p.priceLabel);
  const valid =
    Number.isSafeInteger(p.priceValue) &&
    p.priceValue > 0 &&
    (!p.priceLabel || parsed === p.priceValue);
  const price = valid ? "₹" + p.priceValue.toLocaleString("en-IN") : "";
  const features = [
    p.beds > 0 &&
      p.propertyType !== "commercial" &&
      p.propertyType !== "plot" &&
      p.beds + " bedrooms",
    p.areaSqFt > 0 && p.areaSqFt.toLocaleString("en-IN") + " sq ft",
    price && "asking price " + price,
  ]
    .filter(Boolean)
    .join(", ");
  const description = [
    kind + " " + purpose + (city ? " in " + city : "") + ".",
    features && features + ".",
    "View photos and arrange a site visit on NestMe.",
  ]
    .filter(Boolean)
    .join(" ");
  const raw = p.images?.[0]?.url;
  const image =
    typeof raw === "string" &&
    /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\//.test(raw)
      ? raw
      : null;
  const path = "/properties/" + String(p._id);
  return { path, heading, description, image };
}
export function structuredData(summary) {
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: summary.heading,
    description: summary.description,
    url: origin() + summary.path,
    ...(summary.image ? { image: summary.image } : {}),
  };
}
export function jsonLd(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}
export function sitemapXml(paths, index = false) {
  const root = index ? "sitemapindex" : "urlset",
    tag = index ? "sitemap" : "url";
  const base = origin();
  const items = paths.map(
    (path) =>
      "<" +
      tag +
      "><loc>" +
      base +
      path
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;") +
      "</loc></" +
      tag +
      ">",
  );
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<' +
    root +
    ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    items.join("\n") +
    "</" +
    root +
    ">"
  );
}

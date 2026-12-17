import { publicListings, summarizePrices } from "./discoveryRules.js";
import { escapeSearch } from "./exploreLocalities.js";
import { parsePriceLabel } from "./propertyValidation.js";
import { safeMediaUrl } from "./propertyDetails.js";

export const LOCALITY_TYPES = ["apartment", "villa", "plot", "commercial"];
export const LOCALITY_PURPOSES = ["sale", "rent", "lease"];
export const LOCALITY_PAGE_SIZE = 12;
export const LOCALITY_SAMPLE_LIMIT = 1000;
export const LOCALITY_MAP_LIMIT = 120;
export const LOCALITY_MAX_PAGE = 1000;

export class LocalityInputError extends Error {}

export function readLocalityQuery(params) {
  function text(key, required = false) {
    const value = (params.get(key) || "").trim();
    if ((required && !value) || value.length > 100) {
      throw new LocalityInputError(required ? "Enter a city (1–100 characters)." : `${key} is too long.`);
    }
    return value;
  }
  const city = text("city", true);
  const state = text("state");
  const locality = text("locality");
  const listingType = params.get("listingType") || "sale";
  const propertyType = params.get("propertyType") || "all";
  const view = params.get("view") || "full";
  const page = Number(params.get("page") || "1");
  if (!LOCALITY_PURPOSES.includes(listingType)) throw new LocalityInputError("Choose Buy, Rent or Lease.");
  if (propertyType !== "all" && !LOCALITY_TYPES.includes(propertyType)) throw new LocalityInputError("Choose a valid property type.");
  if (!["full", "summary"].includes(view)) throw new LocalityInputError("Invalid explorer view.");
  if (!Number.isInteger(page) || page < 1 || page > LOCALITY_MAX_PAGE) throw new LocalityInputError("Invalid page.");
  return { city, state, locality, listingType, propertyType, page, view };
}

const exact = (value) => ({ $regex: "^" + escapeSearch(value) + "$", $options: "i" });
const mapped = {
  "location.lat": { $type: "number", $gte: -90, $lte: 90 },
  "location.lng": { $type: "number", $gte: -180, $lte: 180 },
  $nor: [{ "location.lat": 0, "location.lng": 0 }],
};

export function buildLocalityPipeline(criteria) {
  const { city, state, locality, listingType, propertyType, page, view } = criteria;
  const base = {
    ...publicListings,
    city: exact(city),
    ...(state ? { state: exact(state) } : {}),
    listingType,
    propertyType: propertyType === "all" ? { $in: LOCALITY_TYPES } : propertyType,
  };
  const area = locality ? [{ $match: { address: { $regex: escapeSearch(locality), $options: "i" } } }] : [];
  const sort = { createdAt: -1, _id: -1 };
  const sampleFields = { _id: 0, priceValue: 1, priceLabel: 1, areaSqFt: 1 };
  const facets = {
    total: [...area, { $count: "count" }],
    sample: [...area, { $sort: sort }, { $limit: LOCALITY_SAMPLE_LIMIT }, { $project: sampleFields }],
    distribution: [...area, { $group: { _id: "$propertyType", count: { $sum: 1 } } }],
  };
  if (view === "full") {
    facets.listings = [
      ...area, { $sort: sort }, { $skip: (page - 1) * LOCALITY_PAGE_SIZE }, { $limit: LOCALITY_PAGE_SIZE },
      { $project: {
        _id: 1, title: 1, city: 1, state: 1, address: 1, listingType: 1, propertyType: 1,
        priceValue: 1, priceLabel: 1, beds: 1, baths: 1, areaSqFt: 1,
        imageUrl: { $cond: [{ $isArray: "$images" }, { $arrayElemAt: ["$images.url", 0] }, null] },
      } },
    ];
    facets.mappedTotal = [...area, { $match: mapped }, { $count: "count" }];
    facets.mapPoints = [
      ...area, { $match: mapped }, { $sort: sort }, { $limit: LOCALITY_MAP_LIMIT },
      { $project: { _id: 1, title: 1, priceValue: 1, priceLabel: 1, propertyType: 1, location: 1 } },
    ];
    // Suggestions are based on real address text in the selected city and
    // purpose/type, not assumed municipal boundaries or mapped-only listings.
    facets.areas = [
      { $match: { $expr: { $eq: [{ $type: "$address" }, "string"] } } },
      { $project: { address: { $trim: { input: "$address" } } } },
      { $match: { address: { $ne: "" }, $expr: { $lte: [{ $strLenCP: "$address" }, 100] } } },
      { $group: { _id: { $toLower: "$address" }, label: { $first: "$address" }, count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } }, { $limit: 12 },
      { $project: { _id: 0, label: 1, count: 1 } },
    ];
  }
  return [{ $match: base }, { $facet: facets }];
}

// A contradictory legacy price label must not silently enter statistics.
export function usableAskingPrice(property) {
  const n = property?.priceValue;
  if (!Number.isFinite(n) || n <= 0 || n > Number.MAX_SAFE_INTEGER) return null;
  const parsed = parsePriceLabel(property.priceLabel);
  return parsed !== null && Math.abs(parsed - n) > 0.01 ? null : n;
}

export function isExplorerPoint(location) {
  return Number.isFinite(location?.lat) && Number.isFinite(location?.lng) &&
    Math.abs(location.lat) <= 90 && Math.abs(location.lng) <= 180 &&
    !(location.lat === 0 && location.lng === 0);
}

export function localityResponse(criteria, facets = {}, now = new Date()) {
  const total = facets.total?.[0]?.count || 0;
  const distribution = LOCALITY_TYPES.map((type) => ({
    type, count: facets.distribution?.find((row) => row._id === type)?.count || 0,
  }));
  const sample = summarizePrices((facets.sample || []).map((p) => ({
    priceValue: usableAskingPrice(p), areaSqFt: p.areaSqFt,
  })));
  // Combining distinct property types into one median is not useful.
  const comparable = criteria.propertyType !== "all" || distribution.filter((row) => row.count > 0).length === 1;
  const summary = {
    ...sample,
    median: comparable && sample.pricedCount >= 5 ? sample.median : null,
    medianPerSqFt: comparable && sample.areaSample >= 5 ? sample.medianPerSqFt : null,
    comparable,
    truncated: total > sample.count,
  };
  const result = {
    criteria: { city: criteria.city, state: criteria.state, locality: criteria.locality, listingType: criteria.listingType, propertyType: criteria.propertyType },
    total,
    distribution,
    summary,
    asOf: now.toISOString(),
    source: "Current approved, available NestMe listings. Asking prices only; not completed sale prices or valuations.",
  };
  if (criteria.view === "full") {
    result.listings = (facets.listings || []).map((p) => ({
      _id: String(p._id), title: p.title, city: p.city, state: p.state, address: p.address,
      listingType: p.listingType, propertyType: p.propertyType, askingPrice: usableAskingPrice(p),
      beds: p.beds, baths: p.baths, areaSqFt: p.areaSqFt, imageUrl: safeMediaUrl(p.imageUrl),
    }));
    result.areas = (facets.areas || []).filter((a) => typeof a.label === "string" && a.label.trim() && a.label.length <= 100);
    result.mappedTotal = facets.mappedTotal?.[0]?.count || 0;
    result.mapPoints = (facets.mapPoints || []).filter((p) => isExplorerPoint(p.location)).map((p) => ({
      _id: String(p._id), title: p.title, propertyType: p.propertyType,
      askingPrice: usableAskingPrice(p), location: { lat: p.location.lat, lng: p.location.lng },
    }));
    result.page = criteria.page;
    result.pageSize = LOCALITY_PAGE_SIZE;
    result.totalPages = Math.min(LOCALITY_MAX_PAGE, Math.max(1, Math.ceil(total / LOCALITY_PAGE_SIZE)));
    result.pageLimitReached = total > LOCALITY_MAX_PAGE * LOCALITY_PAGE_SIZE;
  }
  return result;
}

export function localityExplorerQuery(filters, page = 1, view = "full") {
  return new URLSearchParams({
    city: filters.city.trim(), state: filters.state.trim(), locality: filters.locality.trim(),
    listingType: filters.listingType, propertyType: filters.propertyType,
    page: String(page), view,
  }).toString();
}

export function localityMapHref(criteria, points) {
  const valid = points.filter((p) => isExplorerPoint(p.location));
  const lat = valid.map((p) => p.location.lat), lng = valid.map((p) => p.location.lng);
  const padY = Math.max(0.01, (Math.max(...lat) - Math.min(...lat)) * 0.1);
  const padX = Math.max(0.01, (Math.max(...lng) - Math.min(...lng)) * 0.1);
  const params = new URLSearchParams({
    view: "map",
    ...(valid.length ? {
      north: String(Math.min(90, Math.max(...lat) + padY)),
      south: String(Math.max(-90, Math.min(...lat) - padY)),
      east: String(Math.min(180, Math.max(...lng) + padX)),
      west: String(Math.max(-180, Math.min(...lng) - padX)),
    } : {}),
    city: criteria.city,
    ...(criteria.state ? { localities: JSON.stringify([{ city: criteria.city, state: criteria.state, address: "" }]) } : {}),
    listingType: criteria.listingType,
    ...(criteria.propertyType === "all" ? {} : { propertyType: criteria.propertyType }),
    ...(criteria.locality ? { q: criteria.locality } : {}),
  });
  return "/explore?" + params;
}

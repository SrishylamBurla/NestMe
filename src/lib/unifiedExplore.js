import { buildPropertySearchQuery, BOUND_KEYS, MapQueryError } from "./propertyMapQuery.js";
import { normalizeSavedCriteria, SEARCH_CRITERIA_KEYS } from "./savedSearchCriteria.js";
import { parsePriceLabel } from "./propertyValidation.js";

export const EXPLORE_PAGE_SIZE = 12;
export const EXPLORE_MAX_PAGE = 1000;
export const VIEW_MODES = ["list", "map", "split"];

export const FILTER_OPTIONS = {
  listingType: [["", "Any purpose"], ["sale", "Buy"], ["rent", "Rent"], ["lease", "Lease"]],
  propertyType: [["", "All property types"], ["apartment", "Apartments"], ["villa", "Villas"], ["plot", "Plots"], ["commercial", "Commercial"]],
  beds: [["", "Any bedrooms"], ...Array.from({ length: 11 }, (_, i) => [String(i), i === 0 ? "Studio / 0" : `${i} BHK`]), ["5+", "5+ BHK"]],
  furnishing: [["", "Any furnishing"], ["none", "Unfurnished"], ["semi", "Semi-furnished"], ["full", "Fully furnished"]],
  sort: [["latest", "Newest first"], ["oldest", "Oldest first"], ["priceLow", "Price: low to high"], ["priceHigh", "Price: high to low"]],
};

export function validMapLocation(location) {
  return Number.isFinite(location?.lat) && Number.isFinite(location?.lng)
    && Math.abs(location.lat) <= 90 && Math.abs(location.lng) <= 180
    && !(location.lat === 0 && location.lng === 0);
}

export function explorerPrice(property) {
  const amount = Number(property.priceValue);
  const label = parsePriceLabel(property.priceLabel);
  if (!Number.isFinite(amount) || amount <= 0 || (label !== null && Math.abs(amount - label) > 0.01)) return "Confirm price";
  const fmt = n => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return amount >= 1e7 ? `₹${fmt(amount / 1e7)} Cr` : amount >= 1e5 ? `₹${fmt(amount / 1e5)} L` : `₹${fmt(amount)}`;
}

export function readExplorePage(value) {
  if (value === null || value === undefined || value === "") return 1;
  const page = Number(value);
  if (!Number.isInteger(page) || page < 1 || page > EXPLORE_MAX_PAGE) throw new MapQueryError("Invalid results page");
  return page;
}

export function buildExploreRequest(params) {
  const { query, sort, bounds } = buildPropertySearchQuery(params);
  const page = readExplorePage(params.get("page"));
  return { query, sort, bounds, page, skip: (page - 1) * EXPLORE_PAGE_SIZE, limit: EXPLORE_PAGE_SIZE };
}

export function exploreParams(criteria = {}, { page = 1, view = "list" } = {}) {
  const params = new URLSearchParams();
  for (const key of SEARCH_CRITERIA_KEYS) {
    const value = criteria[key];
    if (value !== "" && value !== undefined && value !== null) params.set(key, String(value));
  }
  if (page !== 1) params.set("page", String(page));
  if (view !== "list" || params.has("north")) params.set("view", view);
  return params;
}

export function exploreHref(criteria = {}, options = {}) {
  const params = exploreParams(criteria, options);
  return "/explore" + (params.size ? `?${params}` : "");
}

export function readExploreURL(search) {
  const params = new URLSearchParams(search);
  const viewParam = params.get("view");
  const view = VIEW_MODES.includes(viewParam) ? viewParam : params.has("north") ? "split" : "list";
  // Repeated filters in incoming links are also accepted.
  const raw = Object.fromEntries(params);
  for (const key of ["listingType", "propertyType", "beds", "furnishing"]) {
    if (params.has(key)) raw[key] = params.getAll(key).join(",");
  }
  try {
    // Partial bounds must not silently turn into a global search.
    buildPropertySearchQuery(new URLSearchParams(raw));
    const criteria = normalizeSavedCriteria(raw);
    return { criteria, page: readExplorePage(params.get("page")), view, error: "" };
  } catch (error) {
    return { criteria: {}, page: 1, view, error: error.message || "Invalid search" };
  }
}

export function aliasExploreHref(record = {}) {
  const params = new URLSearchParams();
  for (const key of [...SEARCH_CRITERIA_KEYS, "page", "view"]) {
    const val = record[key];
    if (Array.isArray(val)) val.forEach(item => params.append(key, String(item)));
    else if (typeof val === "string") params.set(key, val);
  }
  if (!params.has("view") && !params.has("north")) params.set("view", "list");
  return "/explore" + (params.size ? `?${params}` : "");
}

export function withoutArea(criteria) {
  const next = { ...criteria };
  for (const key of [...BOUND_KEYS, "polygon"]) delete next[key];
  return next;
}

export function withArea(criteria, bounds, polygon = []) {
  const next = withoutArea(criteria);
  for (const key of BOUND_KEYS) next[key] = String(bounds[key]);
  if (polygon.length >= 3) next.polygon = JSON.stringify(polygon);
  return normalizeSavedCriteria(next);
}

export function titleForCriteria(criteria) {
  const kind = FILTER_OPTIONS.propertyType.find(([key]) => key && key === criteria.propertyType)?.[1];
  const purpose = { sale: "for sale", rent: "for rent", lease: "for lease" }[criteria.listingType];
  if (!kind && !purpose) return "Explore properties";
  return `${kind || "Properties"}${purpose ? " " + purpose : ""}`;
}

export function resultPage(properties, total, page) {
  const safe = properties.map(p => ({ ...p, images: Array.isArray(p.images) ? p.images.slice(0, 1) : [] }));
  return {
    properties: safe,
    total,
    mappedOnPage: safe.filter(p => validMapLocation(p.location)).length,
    page,
    pageSize: EXPLORE_PAGE_SIZE,
    totalPages: Math.min(EXPLORE_MAX_PAGE, Math.max(1, Math.ceil(total / EXPLORE_PAGE_SIZE))),
    pageLimitReached: total > EXPLORE_MAX_PAGE * EXPLORE_PAGE_SIZE,
  };
}

import { parsePriceLabel } from "./propertyValidation.js";

export const rentalTypes = ["apartment", "villa", "commercial"];
export const rentalPageSize = 6;
export const comparableLimit = 30;
export const comparableAgeDays = 180;
export const minComparableCount = 3;
export const rentalFields = ["city", "state", "locality", "propertyType", "beds", "maxPrice"];
export class RentalFinderError extends Error {}
const clean = value => typeof value === "string" ? value.trim() : "";
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const exact = value => new RegExp("^" + escapeRegex(clean(value)) + "$", "i");
const same = (left, right) => clean(left).toLowerCase() === clean(right).toLowerCase();
const positive = n => typeof n === "number" && Number.isFinite(n) && n > 0 && n <= Number.MAX_SAFE_INTEGER;
const residential = type => type === "apartment" || type === "villa";
const furnishingValues = ["none", "semi", "full"];

export function normalizeRentalCriteria(raw = {}, { requireCity = true } = {}) {
  const fields = {};
  for (const key of rentalFields) {
    const value = raw[key];
    if (value != null && typeof value !== "string") throw new RentalFinderError("Invalid " + key);
    fields[key] = clean(value);
    if (fields[key].length > 100 || /[\u0000-\u001f]/.test(fields[key])) throw new RentalFinderError("Invalid " + key);
  }
  if (requireCity && !fields.city) throw new RentalFinderError("Enter a city to search for purchase properties.");
  if (fields.propertyType && !rentalTypes.includes(fields.propertyType)) throw new RentalFinderError("Select apartments, villas or commercial properties.");
  if (fields.beds && !/^(?:[0-9]|10)$/.test(fields.beds)) throw new RentalFinderError("Bedrooms must be between 0 and 10.");
  if (fields.propertyType === "commercial") fields.beds = "";
  if (fields.maxPrice) {
    const price = parsePriceLabel(fields.maxPrice);
    if (!positive(price)) throw new RentalFinderError("Enter a valid positive maximum purchase budget (e.g. 80 lakh).");
    fields.maxPrice = String(price);
  }
  return fields;
}

export function buildRentalSearch(params) {
  const criteria = normalizeRentalCriteria(Object.fromEntries(params));
  const page = Number(params.get("page") || 1);
  if (!Number.isInteger(page) || page < 1 || page > 100) throw new RentalFinderError("Invalid results page.");
  const query = {
    listingType: "sale", approvalStatus: "approved", listingStatus: "available",
    city: exact(criteria.city), propertyType: criteria.propertyType || { $in: criteria.beds ? rentalTypes.filter(residential) : rentalTypes },
  };
  if (criteria.state) query.state = exact(criteria.state);
  if (criteria.locality) query.address = new RegExp(escapeRegex(criteria.locality), "i");
  if (criteria.beds) query.beds = Number(criteria.beds);
  if (criteria.maxPrice) query.priceValue = { $gt: 0, $lte: Number(criteria.maxPrice) };
  return { query, criteria, page, skip: (page - 1) * rentalPageSize, limit: rentalPageSize, sort: { createdAt: -1, _id: -1 } };
}

// Never use inconsistent or unrecognized asking prices for an estimate.
export function askingPrice(property) {
  const value = property?.priceValue;
  const label = clean(property?.priceLabel);
  const parsed = parsePriceLabel(label);
  if (!positive(value) || (label && (parsed === null || Math.abs(parsed - value) > 0.01))) return null;
  return value;
}

function comparableIssue(sale) {
  if (!rentalTypes.includes(sale.propertyType) || !clean(sale.city) || !clean(sale.state) || !clean(sale.address)) return "A comparable location or property type is missing.";
  if (!positive(sale.areaSqFt)) return "The listing needs a valid floor area for a comparison.";
  if (residential(sale.propertyType) && (!Number.isInteger(sale.beds) || sale.beds < 1)) return "The listing needs a bedroom count for a comparison.";
  if (!furnishingValues.includes(sale.furnishing)) return "The listing needs furnishing details for a comparison.";
  return "";
}
export function buildComparableQuery(sale, now = new Date()) {
  if (comparableIssue(sale)) return null;
  const query = {
    listingType: "rent", approvalStatus: "approved", listingStatus: "available",
    city: exact(sale.city), state: exact(sale.state), address: exact(sale.address),
    propertyType: sale.propertyType, furnishing: sale.furnishing,
    areaSqFt: { $gte: sale.areaSqFt * 0.75, $lte: sale.areaSqFt * 1.25 },
    priceValue: { $gt: 0 },
    createdAt: { $gte: new Date(Number(now) - comparableAgeDays * 86400000), $lte: now },
  };
  if (residential(sale.propertyType)) query.beds = sale.beds;
  return query;
}

export function rentalEvidence(sale, rentals, now = new Date()) {
  const issue = comparableIssue(sale);
  const result = { saleAsk: askingPrice(sale), count: 0, comparables: [], min: null, max: null, median: null, grossYieldPct: null, capped: rentals.length > comparableLimit, reason: issue };
  if (issue) return result;
  const cutoff = Number(now) - comparableAgeDays * 86400000;
  const seen = new Set();
  const unique = [];
  for (const rent of rentals.slice(0, comparableLimit)) {
    const created = +new Date(rent.createdAt);
    const amount = askingPrice(rent);
    if (rent.listingType !== "rent" || rent.approvalStatus !== "approved" || rent.listingStatus !== "available" ||
      !same(rent.city, sale.city) || !same(rent.state, sale.state) || !same(rent.address, sale.address) ||
      rent.propertyType !== sale.propertyType || rent.furnishing !== sale.furnishing ||
      (residential(sale.propertyType) && rent.beds !== sale.beds) ||
      !positive(rent.areaSqFt) || rent.areaSqFt < sale.areaSqFt * .75 || rent.areaSqFt > sale.areaSqFt * 1.25 ||
      !Number.isFinite(created) || created < cutoff || created > Number(now) || amount === null) continue;
    const signature = [clean(rent.title).toLowerCase().replace(/\s+/g, " "), clean(rent.address).toLowerCase(), rent.areaSqFt, rent.beds].join("|");
    const id = String(rent._id ?? "");
    if (!id || seen.has("id:" + id) || seen.has("listing:" + signature)) continue;
    seen.add("id:" + id); seen.add("listing:" + signature);
    unique.push({ _id: id, title: clean(rent.title), price: amount, areaSqFt: rent.areaSqFt, createdAt: rent.createdAt });
  }
  result.count = unique.length;
  result.comparables = unique.slice(0, 5);
  if (unique.length < minComparableCount) {
    result.reason = "Not enough matching rental listings to estimate a rental-income scenario.";
    return result;
  }
  const prices = unique.map(item => item.price).sort((a, b) => a - b);
  const mid = Math.floor(prices.length / 2);
  result.min = prices[0]; result.max = prices.at(-1);
  result.median = prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2;
  if (result.saleAsk !== null) result.grossYieldPct = Math.round(result.median * 12 / result.saleAsk * 10000) / 100;
  else result.reason = "Confirm the purchase price before calculating gross yield.";
  return result;
}

export function interpretRentalPrompt(prompt) {
  const value = clean(prompt);
  if (!value || value.length > 400) throw new RentalFinderError("Enter a search request of 1–400 characters.");
  const raw = Object.fromEntries(rentalFields.map(key => [key, ""]));
  // Be conservative: never invent a city, budget, bedroom count or property type.
  if (/\b(plots?|land)\b/i.test(value)) throw new RentalFinderError("Rental-income comparisons currently cover apartments, villas and commercial spaces, not plots.");
  if (/\b(apartments?|flats?)\b/i.test(value)) raw.propertyType = "apartment";
  else if (/\bvillas?\b/i.test(value)) raw.propertyType = "villa";
  else if (/\b(commercial|shops?|offices?)\b/i.test(value)) raw.propertyType = "commercial";
  const beds = value.match(/\b(\d{1,2})\s*(?:bhk|bedrooms?|beds?)\b/i);
  if (beds && Number(beds[1]) <= 10) raw.beds = beds[1];
  const price = value.match(/\b(?:under|below|up to|max(?:imum)?(?: budget)?|budget(?: of| is| up to)?)\s*[:=]?\s*(?:₹|rs\.?\s*)?([\d,]+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|l|thousand|k)?\b/i);
  if (price) raw.maxPrice = price[1] + (price[2] || "");
  const location = value.match(/\bin\s+([\p{L}\p{N} .,'-]+?)(?=\s+(?:under|below|up to|max(?:imum)?|budget|with|for|that|near|within|around)\b|[?!;]|$)/iu);
  if (location) {
    const parts = location[1].replace(/[. ]+$/,"").split(",").map(s=>s.trim()).filter(Boolean);
    if (parts.length === 1) raw.city = parts[0];
    if (parts.length >= 2) { raw.locality = parts[0]; raw.city = parts[1]; }
    if (parts.length === 3) raw.state = parts[2];
  }
  return normalizeRentalCriteria(raw, { requireCity: false });
}

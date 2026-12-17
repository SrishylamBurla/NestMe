import { buildPropertySearchQuery, BOUND_KEYS } from "./propertyMapQuery.js";
import { normalizePrice } from "./propertyValidation.js";

export const MAX_SEARCHES = 10;
export const MAX_TRACKED = 250;
export class SearchInputError extends Error {}

export const SEARCH_CRITERIA_KEYS = ["north","south","east","west","q","city","listingType","propertyType","beds","furnishing","minPrice","maxPrice","sort","localities","polygon"];
export function normalizeSavedCriteria(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new SearchInputError("Search criteria are required.");
  const criteria = {};
  for (const key of SEARCH_CRITERIA_KEYS) {
    const v = value[key];
    if (v === undefined || v === null || v === "") continue;
    if (!["string","number"].includes(typeof v) || String(v).length > 5000) throw new SearchInputError(`Invalid ${key}`);
    criteria[key] = String(v);
  }
  const params = new URLSearchParams(criteria);
  if (BOUND_KEYS.some(key=>Object.hasOwn(value,key)) && BOUND_KEYS.some(key=>!params.has(key))) throw new SearchInputError("All four map bounds are required.");
  try { buildPropertySearchQuery(params); }
  catch (error) { throw new SearchInputError(error.message); }
  return criteria;
}
export function normalizeSearchName(value) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 80) throw new SearchInputError("Enter a search name (1–80 characters).");
  return value.trim();
}
export function criteriaURL(criteria) {
  const params = new URLSearchParams(normalizeSavedCriteria(criteria));
  if (params.has("north")) params.set("view", "split");
  return "/explore" + (params.size ? "?" + params : "");
}
export function validPrice(property) {
  try { return normalizePrice(property.priceLabel, property.priceValue).priceValue; }
  catch { return null; }
}
export function snapshot(properties) {
  return properties.map(p=>({propertyId:String(p._id), price:validPrice(p), listingType:p.listingType, updatedAt:p.updatedAt ? new Date(p.updatedAt).toISOString() : ""}));
}
export function detectChanges(previous, properties, {baseline=false, newMatches=true, priceDrops=true}={}) {
  const old = new Map((previous || []).map(p=>[String(p.propertyId),p]));
  const events = [];
  for (const p of properties) {
    const id = String(p._id), before = old.get(id), price = validPrice(p);
    if (baseline) continue;
    if (!before && newMatches) events.push({kind:"match", property:p, key:`match:${id}`});
    if (before && priceDrops && price !== null && typeof before.price === "number" && price < before.price && before.listingType === p.listingType) {
      // One alert per user/property/destination price, even across overlapping searches.
      events.push({kind:"drop", property:p, oldPrice:before.price, price, key:`drop:${id}:${price}`});
    }
  }
  return events;
}

import { amountOf } from "./propertyChecks.js";
export class PropertyInputError extends Error {}
function numeric(value) {
  if ((typeof value !== "string" && typeof value !== "number") || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
export function normalizeLocation(lat, lng) {
  lat = numeric(lat); lng = numeric(lng);
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) {
    throw new PropertyInputError("Pin the exact property location: valid latitude and longitude are required.");
  }
  return { lat, lng };
}
export function isValidLocation(location) {
  try { normalizeLocation(location?.lat, location?.lng); return true; } catch { return false; }
}
export function parsePriceLabel(label) {
  const value = String(label ?? "").trim().replace(/₹|,/g, "").replace(/^rs\.?\s*/i, "");
  const m = value.match(/^(\d+(?:\.\d+)?)\s*(cr(?:ore)?s?|l(?:ac|akh)?s?|k|thousand)?$/i);
  if (!m) return null;
  const unit = (m[2] || "").toLowerCase();
  const factor = unit.startsWith("cr") ? 10000000 : unit.startsWith("l") ? 100000 : unit ? 1000 : 1;
  const amount = Number(m[1]) * factor;
  return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : null;
}
export function normalizePrice(label, value) {
  const priceValue = numeric(value);
  if (priceValue === null || priceValue <= 0 || priceValue > Number.MAX_SAFE_INTEGER) throw new PropertyInputError("Enter a positive price in rupees.");
  const priceLabel = String(label ?? "").trim();
  const parsed = parsePriceLabel(priceLabel);
  if (parsed !== null && Math.abs(parsed - priceValue) > 0.01) throw new PropertyInputError("Price label and price in rupees do not match. Confirm the correct amount.");
  return { priceValue, priceLabel: priceLabel || priceValue.toLocaleString("en-IN") };
}
// Write-time rules are deliberately separate from legacy read/search helpers.
function positiveDecimal(value, max) {
  if (!["string", "number"].includes(typeof value) || !/^\d+(?:\.\d{1,2})?$/.test(String(value).trim())) return null;
  const n = Number(value);
  return n > 0 && n <= max ? n : null;
}
export function calculatedUnitPrice(priceValue, areaSqFt) {
  const price = positiveDecimal(priceValue, Number.MAX_SAFE_INTEGER / 100);
  const area = positiveDecimal(areaSqFt, Number.MAX_SAFE_INTEGER);
  return price === null || area === null ? "" : (price / area).toFixed(2);
}
export function normalizeListingPrice(label, value) {
  const priceValue = positiveDecimal(value, Number.MAX_SAFE_INTEGER / 100);
  if (priceValue === null) throw new PropertyInputError("Enter a positive price in rupees, with at most two decimal places.");
  const priceLabel = String(label ?? "").trim();
  if (priceLabel) {
    const parsed = amountOf(priceLabel);
    if (parsed === null || Math.round(parsed * 100) !== Math.round(priceValue * 100))
      throw new PropertyInputError("Confirm a numeric price label that matches the amount in rupees, or leave it blank.");
  }
  return { priceValue, priceLabel: priceLabel || priceValue.toLocaleString("en-IN", { maximumFractionDigits: 2 }) };
}
function rooms(value, name) {
  if (value == null || value === "") return 0;
  if (!["string", "number"].includes(typeof value) || !/^\d+$/.test(String(value).trim()) || !Number.isSafeInteger(Number(value)))
    throw new PropertyInputError("Enter a non-negative whole number for " + name + ".");
  return Number(value);
}
export function normalizeListingDetails(form, priceValue) {
  const { propertyType, listingType } = form;
  if (!["apartment","villa","plot","commercial"].includes(propertyType))
    throw new PropertyInputError("Select a valid property type.");
  if (!["sale","rent","lease"].includes(listingType))
    throw new PropertyInputError("Select a valid listing purpose.");
  const listingStatus = String(form.listingStatus || "available").toLowerCase();
  if (!["available","sold","rented"].includes(listingStatus))
    throw new PropertyInputError("Select a valid listing status.");
  const areaSqFt = positiveDecimal(form.areaSqFt, Number.MAX_SAFE_INTEGER);
  if (areaSqFt === null) throw new PropertyInputError("Enter a positive area in square feet, with at most two decimal places.");
  const land = propertyType === "plot";
  const residential = propertyType === "apartment" || propertyType === "villa";
  const furnishing = land ? "none" : (form.furnishing || "none");
  if (!["none","semi","full"].includes(furnishing)) throw new PropertyInputError("Select valid furnishing.");
  return { propertyType, listingType, listingStatus, areaSqFt,
    beds: residential ? rooms(form.beds, "bedrooms") : 0,
    baths: land ? 0 : rooms(form.baths, "bathrooms"), furnishing,
    pricePerSqFt: calculatedUnitPrice(priceValue, areaSqFt) };
}
export function validatePropertyForm(form) {
  const price = normalizeListingPrice(form.priceLabel, form.priceValue);
  return { location: normalizeLocation(form.lat, form.lng), ...price, ...normalizeListingDetails(form, price.priceValue) };
}
export function propertyFormData(form, images = []) {
  const validated = validatePropertyForm(form);
  const data = new FormData();
  for (const [key, value] of Object.entries({...form, ...validated, ...validated.location})) {
    if (key === "images" || key === "location") continue;
    if (key === "amenities") { (value || []).forEach(a => data.append("amenities[]", a)); continue; }
    if (value !== null && value !== undefined) data.append(key, String(value));
  }
  for (const image of images.filter(Boolean)) {
    if (typeof File !== "undefined" && image instanceof File) data.append("images", image);
    else data.append("images", JSON.stringify(typeof image === "string" ? {url: image} : image));
  }
  return data;
}

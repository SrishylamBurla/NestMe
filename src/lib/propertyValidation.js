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
export function validatePropertyForm(form) {
  return { location: normalizeLocation(form.lat, form.lng), ...normalizePrice(form.priceLabel, form.priceValue) };
}
export function propertyFormData(form, images = []) {
  const validated = validatePropertyForm(form);
  const data = new FormData();
  for (const [key, value] of Object.entries({...form, ...validated.location, priceLabel: validated.priceLabel, priceValue: validated.priceValue})) {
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

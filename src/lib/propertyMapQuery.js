import { parseLocalities, localityCondition } from "./exploreLocalities.js";

export class MapQueryError extends Error {}

const fail = (message) => { throw new MapQueryError(message); };

function number(params, key, min, max, required = false) {
  const raw = params.get(key);
  if (raw === null || raw.trim() === "") {
    if (required) fail(`${key} is required`);
    return undefined;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    fail(`${key} must be between ${min} and ${max}`);
  }
  return value;
}

function values(params, key, allowed) {
  const raw = params.getAll(key).flatMap(v => v.split(","))
    .map(v => v.trim()).filter(Boolean);
  if (raw.some(v => !allowed.includes(v))) fail(`Invalid ${key}`);
  return [...new Set(raw)];
}

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function text(params, key) {
  const value = (params.get(key) || "").trim();
  if (value.length > 100) fail(`${key} is too long`);
  return value;
}

export const BOUND_KEYS = ["north", "south", "east", "west"];

export function buildPropertyMapQuery(params) {
  return buildPropertySearchQuery(params, { requireBounds: true });
}

// Text-only searches include listings without coordinates. A map area is an
// explicit filter, not an implicit Hyderabad or current-viewport restriction.
export function buildPropertySearchQuery(params, { requireBounds = false } = {}) {
  const query = { approvalStatus: "approved", listingStatus: "available" };
  const conditions = [];
  let bounds = null;
  if (requireBounds || BOUND_KEYS.some(key => params.has(key))) {
    const north = number(params, "north", -90, 90, true);
    const south = number(params, "south", -90, 90, true);
    const east = number(params, "east", -180, 180, true);
    const west = number(params, "west", -180, 180, true);
    if (north <= south) fail("north must exceed south");
    if (east === west) fail("east and west must differ");
    bounds = { north, south, east, west };
    query["location.lat"] = { $gte: south, $lte: north, $type: "number" };
    if (west < east) {
      query["location.lng"] = { $gte: west, $lte: east, $type: "number" };
    } else {
      conditions.push({ $or: [
        { "location.lng": { $gte: west, $lte: 180, $type: "number" } },
        { "location.lng": { $gte: -180, $lte: east, $type: "number" } },
      ] });
    }
    conditions.push({ $nor: [{ "location.lat": 0, "location.lng": 0 }] });
  }

  for (const [key, allowed] of [
    ["listingType", ["sale", "rent", "lease"]],
    ["propertyType", ["apartment", "villa", "plot", "commercial"]],
    ["furnishing", ["none", "semi", "full"]],
  ]) {
    const selected = values(params, key, allowed);
    if (selected.length) query[key] = { $in: selected };
  }
  const beds = values(params, "beds", ["0","1","2","3","4","5","5+","6","7","8","9","10"]);
  if (beds.length) {
    const exact = beds.filter(v => v !== "5+").map(Number);
    if (beds.includes("5+")) {
      conditions.push({ $or: [
        { beds: { $gte: 5 } },
        ...(exact.length ? [{ beds: { $in: exact } }] : []),
      ] });
    } else query.beds = { $in: exact };
  }

  const minPrice = number(params, "minPrice", 0, Number.MAX_SAFE_INTEGER);
  const maxPrice = number(params, "maxPrice", 0, Number.MAX_SAFE_INTEGER);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    fail("minPrice must not exceed maxPrice");
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    query.priceValue = {
      ...(minPrice !== undefined ? { $gte: minPrice } : {}),
      ...(maxPrice !== undefined ? { $lte: maxPrice } : {}),
    };
  }
  const city = text(params, "city");
  if (city) query.city = { $regex: escapeRegex(city), $options: "i" };
  const q = text(params, "q");
  if (q) conditions.push({ $or: ["title","city","address","state"].map(key => ({
    [key]: { $regex: escapeRegex(q), $options: "i" },
  })) });
  let localities;
  try { localities = parseLocalities(params.get("localities")); }
  catch (error) { fail(error.message); }
  if (localities.length) conditions.push(localityCondition(localities));
  const polygonRaw = params.get("polygon");
  if (polygonRaw) {
    if (!bounds) fail("A drawn boundary requires map bounds");
    if (polygonRaw.length > 5000) fail("Polygon is too large");
    let polygon;
    try { polygon = JSON.parse(polygonRaw); } catch { fail("Invalid polygon"); }
    if (!Array.isArray(polygon) || polygon.length < 3 || polygon.length > 60 || polygon.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) || Math.abs(p[0]) > 90 || Math.abs(p[1]) > 180)) fail("Invalid polygon points");
    // Even-odd ray casting using legacy lat/lng fields. Horizontal edges never cross the ray.
    const crossings = polygon.map((a,i) => {
      const b = polygon[(i+1)%polygon.length];
      if (a[0] === b[0]) return 0;
      return { $cond: [{ $and: [
        { $ne: [{ $gt: [a[0], "$location.lat"] }, { $gt: [b[0], "$location.lat"] }] },
        { $lt: ["$location.lng", { $add: [a[1], { $multiply: [{ $subtract: ["$location.lat",a[0]] }, (b[1]-a[1])/(b[0]-a[0])] }] }] }
      ] }, 1, 0] };
    });
    if (Math.max(...polygon.map(p=>p[1])) - Math.min(...polygon.map(p=>p[1])) > 180) fail("Draw a local boundary that does not cross the date line");
    conditions.push({ $expr: { $cond: [{ $and: [{ $isNumber: "$location.lat" }, { $isNumber: "$location.lng" }] }, { $eq: [{ $mod: [{ $add: crossings },2] },1] }, false] } });
  }
  if (conditions.length) query.$and = conditions;

  const limit = number(params, "limit", 1, 250) ?? 150;
  if (!Number.isInteger(limit)) fail("limit must be an integer");
  const sortKey = params.get("sort") || "latest";
  const sorts = {
    latest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    priceLow: { priceValue: 1, _id: 1 },
    priceHigh: { priceValue: -1, _id: -1 },
  };
  if (!Object.hasOwn(sorts, sortKey)) fail("Invalid sort");
  return { query, limit, sort: sorts[sortKey], bounds };
}

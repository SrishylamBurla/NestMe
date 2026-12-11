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

export function buildPropertyMapQuery(params) {
  const north = number(params, "north", -90, 90, true);
  const south = number(params, "south", -90, 90, true);
  const east = number(params, "east", -180, 180, true);
  const west = number(params, "west", -180, 180, true);
  if (north <= south) fail("north must exceed south");
  if (east === west) fail("east and west must differ");

  const query = {
    approvalStatus: "approved",
    listingStatus: "available",
    "location.lat": { $gte: south, $lte: north, $type: "number" },
  };
  const conditions = [];
  if (west < east) {
    query["location.lng"] = { $gte: west, $lte: east, $type: "number" };
  } else {
    conditions.push({ $or: [
      { "location.lng": { $gte: west, $lte: 180, $type: "number" } },
      { "location.lng": { $gte: -180, $lte: east, $type: "number" } },
    ] });
  }
  // (0,0) is usually a missing-location placeholder in property feeds.
  conditions.push({ $nor: [{ "location.lat": 0, "location.lng": 0 }] });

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
  return { query, limit, sort: sorts[sortKey], bounds: { north, south, east, west } };
}

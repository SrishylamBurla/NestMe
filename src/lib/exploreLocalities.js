export const escapeSearch = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function parseLocalities(raw) {
  if (!raw) return [];
  if (raw.length > 5000) throw new Error("Too many locations");
  let list;
  try { list = JSON.parse(raw); } catch { throw new Error("Invalid locations"); }
  if (!Array.isArray(list) || list.length > 8) throw new Error("Select up to eight locations");
  const unique = new Map();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Invalid location");
    const {city, state, address = ""} = item;
    if (typeof city !== "string" || !city.trim() || city.length > 150 ||
        typeof state !== "string" || !state.trim() || state.length > 150 ||
        typeof address !== "string" || address.length > 200) throw new Error("Invalid location");
    const value = {city, state, address};
    unique.set(JSON.stringify(value), value);
  }
  return [...unique.values()];
}
export function localityCondition(localities) {
  const exact = value => ({$regex: "^" + escapeSearch(value) + "$", $options:"i"});
  return {$or:localities.map(({city,state,address}) => ({
    city: exact(city), state: exact(state), ...(address ? {address:exact(address)} : {}),
  }))};
}
export function localityBounds(items) {
  if (!items.length) return null;
  const valid = items.every(p => p.bounds && ["north","south","west","east"].every(k=>Number.isFinite(p.bounds[k])));
  if (!valid) return null;
  const north = Math.max(...items.map(p=>p.bounds.north)), south = Math.min(...items.map(p=>p.bounds.south));
  const east = Math.max(...items.map(p=>p.bounds.east)), west = Math.min(...items.map(p=>p.bounds.west));
  const y = Math.max(0.015, (north-south)*0.12), x = Math.max(0.015, (east-west)*0.12);
  return {north:Math.min(90,north+y),south:Math.max(-90,south-y),east:Math.min(180,east+x),west:Math.max(-180,west-x)};
}

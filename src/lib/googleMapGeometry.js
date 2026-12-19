// Google Maps and Leaflet use the same Web Mercator world-pixel convention.
export function projectMapPoint(location, zoom) {
  const lat = Math.max(-85.05112878, Math.min(85.05112878, location.lat));
  const scale = 256 * 2 ** zoom;
  const sin = Math.sin(lat * Math.PI / 180);
  return {
    x: (location.lng + 180) / 360 * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}
export function googleBoundsToCriteria(bounds) {
  if (!bounds) throw new Error("Wait for the map to finish loading.");
  const b = typeof bounds.toJSON === "function" ? bounds.toJSON() : bounds;
  if (![b.north, b.south, b.east, b.west].every(Number.isFinite) || b.north <= b.south) throw new Error("The current map area is unavailable.");
  return {
    north: Math.min(90, b.north), south: Math.max(-90, b.south),
    east: Math.min(180, b.east), west: Math.max(-180, b.west),
  };
}
export function polygonBounds(points) {
  if (new Set(points.map(p => p.join(","))).size < 3) throw new Error("Choose at least three different points.");
  const area = Math.abs(points.reduce((sum, [y, x], i) => {
    const [ny, nx] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0));
  if (area < 1e-10) throw new Error("Draw a boundary with a non-zero area.");
  const lat = points.map(p => p[0]), lng = points.map(p => p[1]), padding = 0.00001;
  return { north: Math.min(90, Math.max(...lat) + padding), south: Math.max(-90, Math.min(...lat) - padding), west: Math.max(-180, Math.min(...lng) - padding), east: Math.min(180, Math.max(...lng) + padding) };
}

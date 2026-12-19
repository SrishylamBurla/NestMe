// Default to OpenFreeMap, whose public service permits commercial map display.
// Paid providers stay explicit opt-ins. A blocked raster service is never an
// automatic fallback. Public browser credentials must be origin-restricted.
const OPENFREEMAP_STYLES = new Set(["liberty", "positron", "bright", "dark"]);
export function resolveMapProvider({ provider, googleKey, maptilerKey, mode, openFreeMapStyle } = {}) {
  const selected = (provider?.trim() || "openfreemap").toLowerCase();
  if (selected === "openfreemap") {
    const requested = openFreeMapStyle?.trim().toLowerCase();
    const style = OPENFREEMAP_STYLES.has(requested) ? requested : "liberty";
    return { provider: selected, style };
  }
  if (selected === "google") return googleKey?.trim() ? { provider: selected, key: googleKey.trim() } : { provider: selected, error: "Google Maps is not configured. Property search remains available." };
  if (selected === "maptiler") return maptilerKey?.trim() ? { provider: selected, key: maptilerKey.trim() } : { provider: selected, error: "MapTiler is not configured. Property search remains available." };
  // Explicit development-only mode, only after the operator resolves any block
  // and verifies compliance with the public OSM raster tile policy.
  if (selected === "osm-development" && mode === "development") return { provider: selected };
  return { provider: selected, error: "No authorized map provider is configured." };
}

export const mapProvider = resolveMapProvider({
  provider: process.env.NEXT_PUBLIC_MAP_PROVIDER,
  googleKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
  maptilerKey: process.env.NEXT_PUBLIC_MAPTILER_KEY,
  openFreeMapStyle: process.env.NEXT_PUBLIC_OPENFREEMAP_STYLE,
  mode: process.env.NODE_ENV,
});

const osmCredit = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>';
const openFreeMapCredit = '<a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> · &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> · ' + osmCredit;

// OpenFreeMap supplies vector styles, not PNG TileLayer URLs. Restrict styles
// to the supported built-in list rather than accepting an arbitrary remote URL.
export function openFreeMapOptions(config) {
  if (!config || config.error || config.provider !== "openfreemap") return null;
  const style = OPENFREEMAP_STYLES.has(config.style) ? config.style : "liberty";
  return {
    style: "https://tiles.openfreemap.org/styles/" + style,
    attributionControl: { customAttribution: openFreeMapCredit },
    interactive: false,
  };
}

export function rasterTileOptions(config) {
  if (config.error) return null;
  if (config.provider === "maptiler") return {
    url: "https://api.maptiler.com/maps/streets-v4/256/{z}/{x}/{y}.png?key=" + encodeURIComponent(config.key),
    attribution: '&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener noreferrer">MapTiler</a> ' + osmCredit,
    referrerPolicy: "strict-origin-when-cross-origin",
    crossOrigin: true,
  };
  if (config.provider === "osm-development") return {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: osmCredit,
    referrerPolicy: "strict-origin-when-cross-origin",
  };
  return null;
}

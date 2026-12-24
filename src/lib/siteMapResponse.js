import { sitemapXml } from "./siteSeo.js";
export function xml(paths, index = false) {
  return new Response(sitemapXml(paths, index), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
export function unavailable() {
  return new Response("Sitemap temporarily unavailable", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": "300" },
  });
}

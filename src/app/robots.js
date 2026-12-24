import { canIndex, origin } from "@/lib/siteSeo";
export default function robots() {
  return canIndex()
    ? {
        rules: { userAgent: "*", allow: "/", disallow: "/api/" },
        sitemap: origin() + "/sitemap.xml",
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}

import connectDB from "@/lib/db";
import Property from "@/models/Property";
import { liveFilter, canIndex, publicPaths, pageSize } from "@/lib/siteSeo";
import { xml, unavailable } from "@/lib/siteMapResponse";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!canIndex()) return xml([]);
  try {
    await connectDB();
    const total = await Property.countDocuments(liveFilter).maxTimeMS(8000);
    const pages = Object.keys(publicPaths);
    if (!total) return xml(pages);
    return xml(
      [
        "/sitemaps/pages.xml",
        ...Array.from(
          { length: Math.ceil(total / pageSize) },
          (_, i) => "/sitemaps/" + (i + 1) + ".xml",
        ),
      ],
      true,
    );
  } catch {
    return unavailable();
  }
}

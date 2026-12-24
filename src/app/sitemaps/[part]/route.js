import connectDB from "@/lib/db";
import Property from "@/models/Property";
import { canIndex, liveFilter, publicPaths, pageSize } from "@/lib/siteSeo";
import { xml, unavailable } from "@/lib/siteMapResponse";
export const dynamic = "force-dynamic";
export async function GET(req, { params }) {
  const { part } = await params;
  if (!canIndex()) return xml([]);
  if (part === "pages.xml") return xml(Object.keys(publicPaths));
  if (!/^[1-9]\d{0,4}\.xml$/.test(part))
    return new Response(null, { status: 404 });
  try {
    await connectDB();
    const items = await Property.find(liveFilter)
      .select("_id")
      .sort({ createdAt: 1, _id: 1 })
      .skip((parseInt(part, 10) - 1) * pageSize)
      .limit(pageSize)
      .lean()
      .maxTimeMS(8000);
    if (!items.length) return new Response(null, { status: 404 });
    return xml(items.map((p) => "/properties/" + p._id));
  } catch {
    return unavailable();
  }
}

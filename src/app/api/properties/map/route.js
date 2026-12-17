import { rateLimit, clientKey } from "@/lib/apiProtection";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Property from "@/models/Property";
import { buildPropertyMapQuery, MapQueryError } from "@/lib/propertyMapQuery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET(req) {
  try {
    const { query, limit, sort, bounds } = buildPropertyMapQuery(new URL(req.url).searchParams);
    const denied=await rateLimit("public-map",clientKey(req),180,60);if(denied)return denied;
    await connectDB();
    const [properties, total] = await Promise.all([
      Property.find(query)
        .select("_id title listingType propertyType priceLabel priceValue city state address location beds baths areaSqFt furnishing images.url")
        
        .sort(sort).limit(limit).lean().maxTimeMS(8000),
      Property.countDocuments(query).maxTimeMS(8000),
    ]);
    return NextResponse.json({
      properties: properties.map(p => ({ ...p, images: Array.isArray(p.images) ? p.images.slice(0, 1) : [] })), total, returned: properties.length,
      truncated: total > properties.length, bounds,
    }, { headers });
  } catch (error) {
    if (error instanceof MapQueryError) {
      return NextResponse.json({ message: error.message }, { status: 400, headers });
    }
    console.error("MAP PROPERTY SEARCH:", error);
    return NextResponse.json({ message: "Unable to load properties in this area" },
      { status: 500, headers });
  }
}

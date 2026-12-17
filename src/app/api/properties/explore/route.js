import { rateLimit, clientKey } from "@/lib/apiProtection";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Property from "@/models/Property";
import { MapQueryError } from "@/lib/propertyMapQuery";
import { buildExploreRequest, resultPage } from "@/lib/unifiedExplore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function GET(req) {
  try {
    const { query, sort, page, skip, limit } = buildExploreRequest(new URL(req.url).searchParams);
    const denied=await rateLimit("public-explore",clientKey(req),180,60);if(denied)return denied;
    await connectDB();
    const [properties, total] = await Promise.all([
      Property.find(query)
        .select("_id title listingType propertyType priceLabel priceValue city state address location beds baths areaSqFt furnishing images.url")
        .sort(sort).skip(skip).limit(limit).lean().maxTimeMS(8000),
      Property.countDocuments(query).maxTimeMS(8000),
    ]);
    return NextResponse.json(resultPage(properties, total, page), { headers });
  } catch (error) {
    if (error instanceof MapQueryError) return NextResponse.json({ message: error.message }, { status: 400, headers });
    console.error("PROPERTY EXPLORE:", error);
    return NextResponse.json({ message: "Unable to load properties. Please try again." }, { status: 500, headers });
  }
}

import { rateLimit, clientKey } from "@/lib/apiProtection";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Property from "@/models/Property";
import { buildRentalSearch, buildComparableQuery, rentalEvidence, RentalFinderError, comparableLimit } from "@/lib/rentalFinder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const fields = "_id title listingType propertyType approvalStatus listingStatus priceLabel priceValue city state address beds baths areaSqFt furnishing createdAt";

export async function GET(req) {
  try {
    const { query, criteria, page, skip, limit, sort } = buildRentalSearch(new URL(req.url).searchParams);
    const denied=await rateLimit("public-rental-finder",clientKey(req),180,60);if(denied)return denied;
    await connectDB();
    const [sales, total] = await Promise.all([
      Property.find(query).select(fields + " images.url").sort(sort).skip(skip).limit(limit).lean().maxTimeMS(5000),
      Property.countDocuments(query).maxTimeMS(5000),
    ]);
    const now = new Date();
    const cache = new Map();
    const properties = await Promise.all(sales.map(async sale => {
      const filter = buildComparableQuery(sale, now);
      let rentals = [];
      if (filter) {
        const key = JSON.stringify(filter, (_, val) => val instanceof RegExp ? String(val) : val);
        if (!cache.has(key)) cache.set(key, Property.find(filter).select(fields).sort(sort).limit(comparableLimit + 1).lean().maxTimeMS(5000).exec());
        rentals = await cache.get(key);
      }
      return {
        _id: String(sale._id), title: sale.title, propertyType: sale.propertyType, priceLabel: sale.priceLabel,
        city: sale.city, state: sale.state, address: sale.address, beds: sale.beds, baths: sale.baths,
        areaSqFt: sale.areaSqFt, images: (sale.images || []).slice(0, 1).map(({url}) => ({url})),
        evidence: rentalEvidence(sale, rentals, now),
      };
    }));
    return NextResponse.json({ properties, criteria, page, total, totalPages: Math.min(100, Math.max(1, Math.ceil(total / limit))), cappedPages: total > limit * 100, asOf: now.toISOString() }, { headers });
  } catch (error) {
    if (error instanceof RentalFinderError) return NextResponse.json({ message: error.message }, { status: 400, headers });
    console.error("RENTAL FINDER:", error);
    return NextResponse.json({ message: "Unable to load purchase properties. Please try again." }, { status: 500, headers });
  }
}

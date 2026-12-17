import { rateLimit, clientKey } from "@/lib/apiProtection";
import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Property from "@/models/Property";
import { buildLocalityPipeline, localityResponse, LocalityInputError, readLocalityQuery } from "@/lib/localityExplorer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET(req) {
  try {
    const criteria = readLocalityQuery(new URL(req.url).searchParams);
    const denied=await rateLimit("public-locality-explorer",clientKey(req),180,60);if(denied)return denied;
    await connectDB();
    const [facets] = await Property.aggregate(buildLocalityPipeline(criteria)).option({ maxTimeMS: 8000 });
    return NextResponse.json(localityResponse(criteria, facets), { headers });
  } catch (error) {
    if (error instanceof LocalityInputError) {
      return NextResponse.json({ message: error.message }, { status: 400, headers });
    }
    console.error("LOCALITY EXPLORER:", error);
    return NextResponse.json({ message: "Unable to load locality listings. Please try again." }, { status: 500, headers });
  }
}

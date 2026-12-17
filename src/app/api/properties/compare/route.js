import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { visibleProperties } from "@/lib/publicProperties";
import { createComparisonHandler } from "@/lib/comparisonApi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = createComparisonHandler({
  connect: connectDB,
  load: visibleProperties,
  respond: (body, status = 200) => NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  }),
});

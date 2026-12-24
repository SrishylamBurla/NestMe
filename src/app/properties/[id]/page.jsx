import { cache } from "react";
import { notFound } from "next/navigation";
import PropertyClient from "./PropertyClient";
import connectDB from "@/lib/db";
import Property from "@/models/Property";
import {
  publicSummary,
  seo,
  structuredData,
  jsonLd,
  liveFilter,
} from "@/lib/siteSeo";

export const dynamic = "force-dynamic";

// Only request public fields. This lookup never changes listing views.
const summaryFor = cache(async (id) => {
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  try {
    await connectDB();
    const record = await Property.findOne({ _id: id, ...liveFilter })
      .select(
        "approvalStatus listingStatus title city state propertyType listingType beds areaSqFt priceLabel priceValue images.url",
      )
      .lean()
      .maxTimeMS(5000);
    return publicSummary(record);
  } catch (error) {
    console.error("Property preview unavailable", error.name);
    return null;
  }
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const summary = await summaryFor(id);
  if (!summary)
    return {
      title: "Property | NestMe",
      robots: { index: false, follow: false },
    };
  return seo(
    summary.path,
    [summary.heading, summary.description],
    summary.image,
  );
}

export default async function PropertyPage({ params }) {
  const { id } = await params;
  const summary = await summaryFor(id);
  // Private previews still go through the existing authenticated details API.
  return (
    <>
      {summary && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(structuredData(summary)) }}
        />
      )}
      <PropertyClient key={id} preview={summary} />
    </>
  );
}

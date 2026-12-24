import test from "node:test";
import assert from "node:assert/strict";
import {
  origin,
  publicSummary,
  publicPaths,
  seo,
  jsonLd,
  structuredData,
  sitemapXml,
  liveFilter,
} from "../src/lib/siteSeo.js";

const listing = {
  ...liveFilter,
  _id: "123456789012345678901234",
  title: "Two bedroom flat",
  city: "Hyderabad",
  state: "Telangana",
  propertyType: "apartment",
  listingType: "sale",
  priceValue: 10000000,
  priceLabel: "1 Cr",
  beds: 2,
  images: [{ url: "https://res.cloudinary.com/example/image/upload/home.jpg" }],
  owner: "secret-owner",
  address: "secret-address",
  location: { lat: 17.233 },
  description: "secret-text",
};
test("public property preview excludes contact, address, location and freeform descriptions", () => {
  const card = publicSummary(listing);
  const result = seo(card.path, [card.heading, card.description], card.image);
  assert.equal(result.openGraph.images[0].url, listing.images[0].url);
  assert.equal(
    result.alternates.canonical,
    origin() + "/properties/" + listing._id,
  );
  assert.match(result.description, /₹1,00,00,000/);
  assert.doesNotMatch(
    JSON.stringify([card, result, structuredData(card)]),
    /secret-|17\.233/,
  );
});
test("private and unavailable listings never generate summaries", () => {
  for (const v of [
    null,
    { approvalStatus: "pending" },
    { approvalStatus: "rejected" },
    { listingStatus: "sold" },
    { listingStatus: "rented" },
  ]) {
    assert.equal(publicSummary(v ? { ...listing, ...v } : v), null);
  }
});
test("unsupported image URLs and inconsistent prices do not appear on cards", () => {
  const card = publicSummary({
    ...listing,
    priceValue: 123,
    images: [
      { url: "https://res.cloudinary.com.example.com/test/image/upload/a" },
    ],
  });
  assert.equal(card.image, null);
  assert.doesNotMatch(card.description, /₹/);
});
test("structured data cannot break out of a script tag", () => {
  const title = "</script><script>alert(1)</script>";
  const data = structuredData(publicSummary({ ...listing, title }));
  assert.ok(!jsonLd(data).includes("<"));
  assert.deepEqual(JSON.parse(jsonLd(data)), data);
});
test("sitemaps use canonical origins, escaped URLs and public pages only", () => {
  assert.throws(() => origin("http://example.com"));
  assert.throws(() => origin("https://example.com/login"));
  const xml = sitemapXml(Object.keys(publicPaths));
  assert.match(xml, /\/explore<\/loc>/);
  assert.doesNotMatch(
    xml,
    /admin|saved|login|checkout|shortlists|reset-password/,
  );
  assert.match(sitemapXml(["/a?x=1&y=2"]), /1&amp;y/);
  assert.match(sitemapXml(["/sitemaps/1.xml"], true), /<sitemapindex/);
});

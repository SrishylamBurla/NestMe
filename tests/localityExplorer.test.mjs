import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLocalityPipeline, isExplorerPoint, localityMapHref, localityResponse,
  readLocalityQuery, usableAskingPrice, LOCALITY_PAGE_SIZE, LOCALITY_MAP_LIMIT,
} from "../src/lib/localityExplorer.js";

const criteria = (params = "") => readLocalityQuery(new URLSearchParams("city=Hyderabad&" + params));
const now = new Date("2026-12-17T06:00:00Z");

test("defaults to buy and all types, validates bounded scalar input", () => {
  assert.equal(criteria().propertyType, "all");
  assert.equal(criteria().listingType, "sale");
  assert.equal(criteria().page, 1);
  for (const q of ["listingType=all", "propertyType=$ne", "view=bogus", "page=0", "page=1.5", "page=1001", "locality=" + "a".repeat(101)]) {
    assert.throws(() => criteria(q));
  }
  assert.throws(() => readLocalityQuery(new URLSearchParams("city=%20")));
});

test("pipeline uses only approved available properties, exact city/state and literal locality", () => {
  const pipeline = buildLocalityPipeline(criteria("state=Telangana&locality=a.*&propertyType=apartment&page=2"));
  assert.equal(pipeline[0].$match.approvalStatus, "approved");
  assert.equal(pipeline[0].$match.listingStatus, "available");
  assert.equal(pipeline[0].$match.city.$regex, "^Hyderabad$");
  assert.equal(pipeline[0].$match.state.$regex, "^Telangana$");
  assert.equal(pipeline[0].$match.propertyType, "apartment");
  const facets = pipeline[1].$facet;
  assert.equal(facets.listings[0].$match.address.$regex, "a\\.\\*");
  assert.equal(facets.listings.find((s) => s.$skip).$skip, LOCALITY_PAGE_SIZE);
  assert.equal(facets.mapPoints.find((s) => s.$limit).$limit, LOCALITY_MAP_LIMIT);
  assert.equal(facets.listings.at(-1).$project.owner, undefined);
  assert.equal(facets.areas[0].$match.$expr.$eq[1], "string");
});

test("summary request skips expensive listing/map/area facets", () => {
  const fields = Object.keys(buildLocalityPipeline(criteria("view=summary"))[1].$facet);
  assert.deepEqual(fields, ["total", "sample", "distribution"]);
});

test("legacy mismatch and invalid price are excluded, Indian labels are understood", () => {
  assert.equal(usableAskingPrice({ priceLabel: "1.00cr", priceValue: 1000000 }), null);
  assert.equal(usableAskingPrice({ priceLabel: "85Lakhs", priceValue: 8500000 }), 8500000);
  assert.equal(usableAskingPrice({ priceValue: 40000 }), 40000);
  for (const priceValue of [null, 0, -1, Infinity, "8500000"]) assert.equal(usableAskingPrice({ priceValue }), null);
});

test("sparse listings retain observed prices without publishing a median or fake values", () => {
  const result = localityResponse(criteria("propertyType=apartment"), {
    total: [{ count: 2 }], distribution: [{ _id: "apartment", count: 2 }],
    sample: [{ priceValue: 8500000, areaSqFt: 1150 }, { priceValue: 15000000, areaSqFt: 164 }],
  }, now);
  assert.equal(result.total, 2);
  assert.equal(result.summary.pricedCount, 2);
  assert.equal(result.summary.min, 8500000);
  assert.equal(result.summary.max, 15000000);
  assert.equal(result.summary.median, null);
  assert.equal(result.summary.medianPerSqFt, null);
  assert.equal(result.asOf, now.toISOString());
});

test("median appears for at least five comparable prices; mixed types suppress it", () => {
  const sample = [1, 2, 3, 4, 5].map((p) => ({ priceValue: p * 1000000, areaSqFt: 1000 }));
  const facets = { total: [{ count: 5 }], sample, distribution: [{ _id: "apartment", count: 5 }] };
  assert.equal(localityResponse(criteria(), facets, now).summary.median, 3000000);
  assert.equal(localityResponse(criteria(), facets, now).summary.medianPerSqFt, 3000);
  const mixed = localityResponse(criteria(), { ...facets, distribution: [{ _id: "apartment", count: 3 }, { _id: "villa", count: 2 }] }, now);
  assert.equal(mixed.summary.median, null);
  assert.equal(mixed.summary.comparable, false);
  assert.equal(mixed.summary.min, 1000000);
});

test("empty results and capped sample do not fabricate metrics", () => {
  const result = localityResponse(criteria(), {}, now);
  assert.equal(result.total, 0);
  assert.equal(result.summary.min, null);
  assert.equal(result.summary.max, null);
  assert.equal(result.mappedTotal, 0);
  assert.deepEqual(result.listings, []);
  assert.deepEqual(result.mapPoints, []);
  const truncated = localityResponse(criteria(), { total: [{ count: 1001 }], sample: Array.from({ length: 1000 }, () => ({ priceValue: 1 })) }, now);
  assert.equal(truncated.summary.truncated, true);
});

test("listings remain visible without coordinates and no private owner fields are returned", () => {
  const property = { _id: "a", title: "Test property", priceValue: 100, imageUrl: "javascript:alert(1)", owner: "private", location: { lat: null, lng: 78.5 } };
  const result = localityResponse(criteria(), { listings: [property], mapPoints: [property] }, now);
  assert.equal(result.listings.length, 1);
  assert.equal(result.listings[0].imageUrl, "");
  assert.equal(result.listings[0].owner, undefined);
  assert.equal(result.mapPoints.length, 0);
  assert.equal(isExplorerPoint({ lat: 0, lng: 1 }), true);
  assert.equal(isExplorerPoint({ lat: 0, lng: 0 }), false);
  assert.equal(isExplorerPoint({ lat: 91, lng: 78 }), false);
  assert.equal(isExplorerPoint({ lat: "17", lng: 78 }), false);
});

test("map link uses actual coordinates and omits all property type filter", () => {
  const result = localityMapHref(criteria(), [{ location: { lat: 17.4, lng: 78.5 } }]);
  const parsed = new URL(result, "https://nestme.in");
  assert.ok(Number(parsed.searchParams.get("north")) > 17.4);
  assert.ok(Number(parsed.searchParams.get("south")) < 17.4);
  assert.equal(parsed.searchParams.get("propertyType"), null);
  const unmapped = new URL(localityMapHref(criteria(), []), "https://nestme.in");
  assert.equal(unmapped.searchParams.get("north"), null);
  assert.equal(unmapped.searchParams.get("city"), criteria().city);
  assert.equal(unmapped.searchParams.get("view"), "map");
});

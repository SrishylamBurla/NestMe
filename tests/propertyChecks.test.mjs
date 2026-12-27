import test from "node:test";
import assert from "node:assert/strict";
import { checks, accurate } from "../src/lib/propertyChecks.js";
import { assessListing } from "../src/lib/listingQuality.js";
test("Indian price units and grouping agree with stored rupees", () => {
  for (const [priceLabel, priceValue] of [
    ["85 Lakhs", 8500000],
    ["₹1,00,00,000", 10000000],
    ["Rs. 25k", 25000],
    ["1.5 Cr", 15000000],
    ["", 20000],
  ])
    assert.equal(accurate({ priceValue, priceLabel }), true);
  for (const priceLabel of ["1.00cr", "ask", "10,0", "0"])
    assert.equal(accurate({ priceValue: 1000000, priceLabel }), false);
});
const base = {
  title: "Open plot",
  listingType: "sale",
  city: "Hyderabad",
  priceValue: 1000000,
  priceLabel: "10L",
  propertyType: "plot",
  images: [{ url: "https://example.org/photo" }],
  location: { lat: 17.4, lng: 78.4 },
};
test("pin review distinguishes invalid and distant points", () => {
  assert.deepEqual(checks(base), []);
  for (const location of [
    { lat: null, lng: 78 },
    { lat: 0, lng: 0 },
    { lat: 100, lng: 0 },
  ])
    assert.equal(checks({ ...base, location })[0].blocking, true);
  assert.deepEqual(
    checks({ ...base, location: { lat: 20.31, lng: 78.86 } }).map((x) => [
      x.kind,
      x.blocking,
    ]),
    [["pin", false]]
  );
  assert.deepEqual(
    checks({ ...base, city: "Pune", location: { lat: 18.5, lng: 73.85 } }),
    []
  );
});
test("missing and repeated photos", () => {
  assert.equal(checks({ ...base, images: [] })[0].blocking, true);
  assert.equal(
    checks({ ...base, images: [...base.images, ...base.images] })[0].blocking,
    false
  );
});
test("review conflicting purpose and plot rooms", () => {
  assert.deepEqual(
    checks({ ...base, title: "Plot for rent", beds: 2 }).map((x) => x.kind),
    ["purpose", "details"]
  );
});
test("verification blocked on conflicting purpose", () => {
  const p = {
    ...base,
    approvalStatus: "approved",
    listingStatus: "available",
    address: "KPHB",
    state: "Telangana",
  };
  assert.ok(assessListing(p).canVerify);
  assert.equal(
    assessListing({ ...p, title: "Plot for rent" }).canVerify,
    false
  );
});

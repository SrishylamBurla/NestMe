import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assessListing,
  isDue,
  hasDuplicateKey,
  reportInput,
  revisionFilter,
} from "../src/lib/listingQuality.js";
import ListingReport from "../src/models/ListingReport.js";
import Property from "../src/models/Property.js";

const now = Date.parse("2026-12-24T00:00:00Z");
const p = {
  approvalStatus: "approved",
  listingStatus: "available",
  priceValue: 10000000,
  priceLabel: "1 cr",
  address: "Flat 1",
  city: "Hyderabad",
  state: "Telangana",
  location: { lat: 17.4, lng: 78.4 },
  propertyType: "apartment",
  amenities: ["lift"],
  description: "A".repeat(80),
  images: [1, 2, 3].map((i) => ({ url: "https://example.org/" + i })),
  areaSqFt: 1200,
  createdAt: "2026-11-24T00:00:00Z",
};
test("complete listings score 100 without auto-verification", () => {
  assert.deepEqual(assessListing(p), {
    score: 100,
    issues: [],
    canVerify: true,
  });
  assert.equal(new Property(p).listingVerifiedAt, undefined);
  assert.equal(
    assessListing({ ...p, images: [p.images[0], p.images[0], p.images[0]] })
      .score,
    95,
  );
  assert.equal(
    assessListing({ ...p, propertyType: "plot", amenities: [] }).score,
    100,
  );
});
test("review cannot verify unavailable, incomplete or inconsistent listings", () => {
  for (const change of [
    { listingStatus: "sold" },
    { approvalStatus: "pending" },
    { priceValue: 1000000 },
    { priceLabel: "unknown" },
    { location: { lat: null, lng: 78 } },
    { address: " " },
    { images: [] },
  ]) {
    assert.equal(assessListing({ ...p, ...change }).canVerify, false);
  }
  assert.equal(assessListing({}).score, 0);
});
test("confirmation is due at 30 days independently of views and updates", () => {
  assert.equal(isDue(p, now - 1), false);
  assert.equal(isDue({ ...p, updatedAt: new Date(now) }, now), true);
  assert.equal(
    isDue({ ...p, availabilityConfirmedAt: new Date(now - 1) }, now),
    false,
  );
  assert.equal(isDue({ ...p, listingStatus: "sold" }, now), false);
});
test("duplicate detection requires a complete address and positive area", () => {
  assert.equal(hasDuplicateKey(p), true);
  for (const change of [{ areaSqFt: 0 }, { address: " " }, { city: null }])
    assert.equal(hasDuplicateKey({ ...p, ...change }), false);
});
test("reports restrict reasons and length and discard client identity and status", () => {
  assert.deepEqual(
    reportInput({
      reason: "Duplicate",
      detail: " abc ",
      reporter: 1,
      status: "resolved",
    }),
    { reason: "Duplicate", detail: "abc" },
  );
  for (const detail of [3, {}, [], "a".repeat(501)])
    assert.equal(reportInput({ reason: "Duplicate", detail }), null);
  assert.equal(reportInput({ reason: { $ne: null } }), null);
  assert.ok(
    ListingReport.schema
      .indexes()
      .some(
        ([keys, opt]) =>
          keys.reporter &&
          keys.property &&
          opt.unique &&
          opt.partialFilterExpression.status === "open",
      ),
  );
});
test("verification supports older documents and checks review revisions", () => {
  assert.equal(revisionFilter(0).$or.length, 2);
  assert.deepEqual(revisionFilter(5), { qualityRevision: 5 });
  for (const value of [-1, {}, 1.1]) assert.throws(() => revisionFilter(value));
});
const source = (path) =>
  readFileSync(new URL("../src/" + path, import.meta.url), "utf8");
test("approval changes, edits and media changes clear verification and advance revision", () => {
  for (const path of [
    "lib/propertyReview.js",
    "app/api/properties/[id]/route.js",
    "app/api/properties/[id]/media/route.js",
  ]) {
    assert.match(source(path), /listingVerifiedAt\s*[:=]\s*null/);
    assert.match(source(path), /qualityRevision/);
  }
});

// Exercise the actual route functions with isolated persistence and identity.
function handlers(path, models) {
  const code = source(path)
    .replace(/^import [^;]+;/gm, "")
    .replaceAll("export ", "");
  const deps = {
    ...models,
    validObjectId: (v) => /^[a-f0-9]{24}$/.test(v),
    assessListing,
    reportInput,
    revisionFilter,
    hasDuplicateKey,
    isDue,
    FRESH_DAYS: 30,
    json: (data, status = 200) => ({ data, status }),
    readJson: async (r) => r,
    rateLimit: async () => null,
    protectedRoute: (fn, roles) => (req, ctx, user) =>
      roles && !roles.includes(user.role)
        ? { status: 403 }
        : fn(req, ctx, user),
  };
  return Function(
    ...Object.keys(deps),
    code + "\nreturn POST;",
  )(...Object.values(deps));
}
const id = "123456789012345678901234";
test("report identity is server assigned and confirmation is scoped to the owner", async () => {
  const records = [];
  const post = handlers("app/api/properties/[id]/quality/route.js", {
    ListingReport: { create: async (row) => records.push(row) },
    Property: {
      exists: async (f) => f.owner.$ne !== "owner",
      findOneAndUpdate: (f) => ({
        select: () => ({
          lean: async () =>
            f.owner === "owner"
              ? { availabilityConfirmedAt: new Date() }
              : null,
        }),
      }),
    },
  });
  const ctx = { params: { id } },
    viewer = { _id: "viewer" },
    owner = { _id: "owner" };
  const report = {
    action: "report",
    reason: "Duplicate",
    reporter: "fake",
    status: "resolved",
  };
  assert.equal((await post(report, ctx, viewer)).status, 201);
  assert.deepEqual(records, [
    { reporter: "viewer", property: id, reason: "Duplicate", detail: "" },
  ]);
  assert.equal((await post(report, ctx, owner)).status, 404);
  assert.equal((await post({ action: "confirm" }, ctx, viewer)).status, 409);
  assert.equal((await post({ action: "confirm" }, ctx, owner)).status, 200);
});
test("only admins moderate, and stale badge requests fail without overwriting a newer review", async () => {
  let listing = p;
  const edits = [];
  const post = handlers("app/api/admin/property-quality/route.js", {
    Property: {
      findOne: () => ({ select: () => ({ lean: async () => listing }) }),
      updateOne: async (f, u) => {
        edits.push(u);
        return { matchedCount: 1 };
      },
    },
    ListingReport: {
      updateOne: async (f, u) => {
        assert.equal(f.status, "open");
        assert.equal(u.$set.reviewedBy, "admin1");
        return { matchedCount: 1 };
      },
    },
  });
  const admin = { role: "admin", _id: "admin1" },
    verify = { id, action: "verify", revision: 2 };
  assert.equal((await post(verify, {}, { role: "agent" })).status, 403);
  assert.equal((await post(verify, {}, admin)).status, 200);
  assert.ok(edits[0].$set.listingVerifiedAt instanceof Date);
  listing = null;
  assert.equal((await post(verify, {}, admin)).status, 409);
  assert.equal(edits.length, 1);
  assert.equal((await post({ id, action: "resolved" }, {}, admin)).status, 200);
});

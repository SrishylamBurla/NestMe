import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comparisonQuery, normalizeCompareIds, MAX_COMPARISON_IDS } from "../src/lib/comparisonSelection.js";
import { createComparisonHandler } from "../src/lib/comparisonApi.js";

const ids = [
  "6a65df512fd84f6034562ecc",
  "6a080339889a588291013fbd",
  "6a69f6b077130d2ea6e2854e",
];
const request = search => new Request("http://localhost:3000/api/properties/compare" + (search ? "?" + search : ""));
const respond = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
function fixture() {
  let connections = 0;
  let requested = null;
  const handler = createComparisonHandler({
    connect: async () => { connections++; },
    load: async selection => {
      requested = selection;
      return selection.map(_id => ({ _id, title: "Fixture listing" }));
    },
    respond,
  });
  return {handler, connections: () => connections, requested: () => requested};
}

test("actual three IDs in screenshot are valid and the comparison API accepts them", async () => {
  const { handler, connections, requested } = fixture();
  const query = comparisonQuery(ids);
  const res = await handler(request(query));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  const data = await res.json();
  assert.deepEqual(data.properties.map(property => property._id), ids);
  assert.deepEqual(requested(), ids);
  assert.equal(connections(), 1);
});

test("comparison handler accepts an empty selection without requiring MongoDB", async () => {
  const { handler, connections } = fixture();
  const res = await handler(request(""));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { properties: [] });
  assert.equal(connections(), 0);
});

test("malformed and excessive API selections are rejected before querying MongoDB", async () => {
  const { handler, connections } = fixture();
  for (const query of [
    "id=compare",
    "id=not-an-object-id",
    "id=%7B%22%24ne%22%3Anull%7D",
    new URLSearchParams([...ids, "000000000000000000000004", "000000000000000000000005"].map(id => ["id", id])).toString(),
  ]) {
    const res = await handler(request(query));
    assert.equal(res.status, 400);
    assert.equal((await res.json()).message, "Invalid property selection");
  }
  assert.equal(connections(), 0);
});

test("browser selection normalizes case, removes duplicates and enforces four-property maximum", () => {
  const fourth = "000000000000000000000004";
  const fifth = "000000000000000000000005";
  assert.deepEqual(normalizeCompareIds([ids[0].toUpperCase(), ids[0], "compare", null, ids[1], ids[2], fourth, fifth]), [...ids, fourth]);
  assert.equal(MAX_COMPARISON_IDS, 4);
  assert.deepEqual(normalizeCompareIds("invalid"), []);
  assert.deepEqual(new URLSearchParams(comparisonQuery(ids)).getAll("id"), ids);
});

test("unavailable properties are omitted without failing valid selections", async () => {
  const handler = createComparisonHandler({
    connect: async () => {},
    load: async selected => [{_id: selected[1], title:"Available fixture"}],
    respond,
  });
  const res = await handler(request(comparisonQuery(ids)));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {properties:[{_id:ids[1],title:"Available fixture"}]});
});

test("comparison route is registered separately from dynamic property details and uses public-only lookup", () => {
  const route = readFileSync(new URL("../src/app/api/properties/compare/route.js", import.meta.url), "utf8");
  assert.match(route, /export const GET = createComparisonHandler/);
  assert.match(route, /load: visibleProperties/);
  const lookup = readFileSync(new URL("../src/lib/publicProperties.js", import.meta.url), "utf8");
  assert.match(lookup, /Property\.find\(\{\.\.\.publicListings,_id:\{\$in:ids\}\}\)/);
});

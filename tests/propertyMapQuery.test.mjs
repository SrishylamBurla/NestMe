import test from "node:test";
import assert from "node:assert/strict";
import { buildPropertyMapQuery, MapQueryError } from "../src/lib/propertyMapQuery.js";

const make = (overrides = {}) => buildPropertyMapQuery(new URLSearchParams({
  north: 17.7, south: 17.1, east: 78.8, west: 78.1, ...overrides,
}));
test("only approved and available properties", () => {
  const {query, limit} = make();
  assert.equal(query.approvalStatus, "approved");
  assert.equal(query.listingStatus, "available");
  assert.equal(query["location.lat"].$gte, 17.1);
  assert.equal(query["location.lng"].$lte, 78.8);
  assert.equal(limit, 150);
});
test("combined price, listing, furnishing and beds filters", () => {
  const {query} = make({minPrice: 0, maxPrice: 9000000, listingType: "sale",
    propertyType: "apartment,villa", beds: "2,3", furnishing: "semi"});
  assert.deepEqual(query.priceValue, {$gte: 0, $lte: 9000000});
  assert.deepEqual(query.propertyType.$in, ["apartment","villa"]);
  assert.deepEqual(query.beds.$in, [2,3]);
  assert.deepEqual(query.listingType.$in, ["sale"]);
  assert.deepEqual(query.furnishing.$in, ["semi"]);
});
test("rejects invalid bounds, filters, limits and sort", () => {
  for (const options of [{north:""}, {north:91}, {south:18}, {east:78.1},
    {west:181}, {limit:251}, {limit:2.5}, {minPrice:100,maxPrice:1},
    {listingType:"invalid"}, {sort:"constructor"}, {beds:"NaN"}]) {
    assert.throws(() => make(options), MapQueryError);
  }
});
test("escapes text input and combines it with antimeridian and 5+ filters", () => {
  const {query} = make({west:170,east:-170,q:"a.*",city:"[x]",beds:"2,5+"});
  assert.equal(query.city.$regex, "\\[x\\]");
  assert.equal(query.$and[0].$or[0]["location.lng"].$gte, 170);
  assert.equal(query.$and[2].$or[0].beds.$gte, 5);
  assert.equal(query.$and[3].$or[0].title.$regex, "a\\.\\*");
});
test("stable sort and limit", () => {
  const {sort,limit} = make({sort:"priceLow",limit:250});
  assert.deepEqual(sort,{priceValue:1,_id:1});
  assert.equal(limit,250);
});
test("polygon rejects malformed coordinates and emits expression",()=>{assert.throws(()=>make({polygon:"[]"}),MapQueryError);assert.throws(()=>make({polygon:"[[17,78],[17,78],[99,78]]"}),MapQueryError);assert.ok(make({polygon:"[[17.2,78.2],[17.5,78.2],[17.5,78.5]]"}).query.$and.some(x=>x.$expr));});

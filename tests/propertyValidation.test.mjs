import test from "node:test";
import assert from "node:assert/strict";
import {normalizeLocation,isValidLocation,normalizePrice,parsePriceLabel,propertyFormData} from "../src/lib/propertyValidation.js";
test("location accepts numbers and form strings",()=>assert.deepEqual(normalizeLocation("17.385","78.48"),{lat:17.385,lng:78.48}));
test("reject invalid locations",()=>{for(const p of [[null,78],["",78],[17,undefined],[91,78],[17,181],[0,0],["NaN",78]])assert.throws(()=>normalizeLocation(...p));});
test("accept valid zero on one axis",()=>assert.equal(isValidLocation({lat:0,lng:20}),true));
test("Indian label parsing",()=>{assert.equal(parsePriceLabel("1.00cr"),10000000);assert.equal(parsePriceLabel("85Lakhs"),8500000);assert.equal(parsePriceLabel("₹40,000"),40000);});
test("reject mismatch and invalid prices",()=>{assert.throws(()=>normalizePrice("1.00cr",1000000));assert.throws(()=>normalizePrice("",0));assert.equal(normalizePrice("1 Cr",10000000).priceValue,10000000);});
test("form preserves coordinates, price, and image contract",()=>{const data=propertyFormData({lat:17.4,lng:78.4,priceLabel:"85 Lakhs",priceValue:"8500000",amenities:["pool"]},[{url:"https://example.com/a.jpg"}]);assert.equal(data.get("lat"),"17.4");assert.equal(data.get("lng"),"78.4");assert.equal(data.get("amenities[]"),"pool");assert.equal(JSON.parse(data.get("images")).url,"https://example.com/a.jpg");});

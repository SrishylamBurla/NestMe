import test from "node:test";
import assert from "node:assert/strict";
import { calculateMortgage, safeMediaUrl, canEditMedia, ratingSummary } from "../src/lib/propertyDetails.js";
test("standard EMI",()=>{const result=calculateMortgage(8500000,20,8.5,20);assert.ok(Math.abs(result.monthly-59011)<10);assert.equal(result.principal,6800000);});
test("zero interest and full down payment",()=>{assert.equal(calculateMortgage(120000,0,0,1).monthly,10000);assert.equal(calculateMortgage(120000,100,8,20).monthly,0);});
test("invalid mortgage inputs",()=>{assert.equal(calculateMortgage(100,-1,8,20),null);assert.equal(calculateMortgage(100,20,8,0),null);});
test("only HTTPS media",()=>{assert.equal(safeMediaUrl("javascript:alert(1)"),"");assert.equal(safeMediaUrl("http://example.com/a"),"");assert.equal(safeMediaUrl("https://user:pw@example.com"),"");assert.equal(safeMediaUrl("https://example.com/plan.pdf"),"https://example.com/plan.pdf");});
test("media permissions",()=>{const p={owner:{_id:"owner"},agent:{_id:"agent"}};assert.ok(canEditMedia(p,{_id:"owner",role:"user"}));assert.ok(canEditMedia(p,{_id:"another",role:"admin"}));assert.ok(canEditMedia(p,{_id:"u",role:"agent",agentProfileId:"agent"}));assert.equal(canEditMedia(p,{_id:"u",role:"user",agentProfileId:"agent"}),false);assert.equal(canEditMedia(p,null),false);});
test("review distribution is based on actual ratings",()=>{const r=ratingSummary([{rating:5},{rating:3},{rating:5},{rating:0}]);assert.equal(r.count,3);assert.equal(r.bars[0].count,2);assert.equal(r.bars[1].percent,0);assert.equal(r.average,13/3);assert.equal(ratingSummary([]).average,0);});

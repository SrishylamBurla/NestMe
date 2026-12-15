import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSavedCriteria,normalizeSearchName,criteriaURL,snapshot,detectChanges,validPrice } from "../src/lib/savedSearchCriteria.js";
const b={north:17.7,south:17.1,east:78.8,west:78.1};
const property=(changes={})=>({_id:"p1",title:"Test apartment",listingType:"sale",priceValue:8500000,priceLabel:"85 L",updatedAt:"2026-12-01T00:00:00.000Z",...changes});
test("saved criteria preserve bounds, polygon, localities and filters, not raw Mongo operators",()=>{
  const polygon=JSON.stringify([[17.2,78.2],[17.5,78.3],[17.3,78.4]]);
  const localities=JSON.stringify([{city:"Hyderabad",state:"Telangana",address:"Tellapur"}]);
  const value=normalizeSavedCriteria({...b,polygon,localities,listingType:"sale",beds:"3",maxPrice:9000000,$where:"bad",limit:999});
  assert.equal(value.polygon,polygon);
  assert.equal(value.localities,localities);
  assert.equal(value.maxPrice,"9000000");
  assert.equal(value.$where,undefined);
  assert.equal(value.limit,undefined);
  assert.equal(new URL(criteriaURL(value),"https://example.test").searchParams.get("polygon"),polygon);
});
test("invalid search input fails",()=>{
  assert.throws(()=>normalizeSavedCriteria({...b,north:100}));
  assert.throws(()=>normalizeSavedCriteria({...b,minPrice:200,maxPrice:100}));
  assert.throws(()=>normalizeSavedCriteria({...b,listingType:"other"}));
  assert.throws(()=>normalizeSavedCriteria({...b,localities:"not JSON"}));
  assert.throws(()=>normalizeSearchName(" "));
  assert.equal(normalizeSearchName(" Home "), "Home");
});
test("baseline never creates notifications",()=>{
  assert.deepEqual(detectChanges([], [property()],{baseline:true}),[]);
});
test("new matching property emits one stable key",()=>{
  const first=detectChanges([], [property()]);
  assert.equal(first.length,1);
  assert.equal(first[0].key,"match:p1");
  assert.deepEqual(detectChanges(snapshot([property()]),[property()]),[]);
});
test("price drop detection uses verified stored amounts and deterministic keys",()=>{
  const p=property({priceValue:8000000,priceLabel:"80 L",updatedAt:"2026-12-02T00:00:00.000Z"});
  const events=detectChanges(snapshot([property()]),[p]);
  assert.equal(events[0].oldPrice,8500000);
  assert.equal(events[0].price,8000000);
  assert.equal(events[0].kind,"drop");
  assert.equal(events[0].key,detectChanges(snapshot([property()]),[p])[0].key);
  assert.equal(events[0].key,detectChanges(snapshot([property()]),[{...p,updatedAt:"2026-12-03T00:00:00.000Z"}])[0].key);
  assert.deepEqual(detectChanges(snapshot([p]),[p]),[]);
});
test("price increase or inconsistent amount does not trigger drop",()=>{
  const old=snapshot([property()]);
  assert.deepEqual(detectChanges(old,[property({priceValue:9000000,priceLabel:"90 L"})]),[]);
  assert.deepEqual(detectChanges(old,[property({priceValue:8000000,priceLabel:"85 L"})]),[]);
  assert.equal(validPrice(property({priceValue:null})),null);
});
test("sale to rent is not a comparable price drop",()=>{
  assert.deepEqual(detectChanges(snapshot([property()]),[property({listingType:"rent",priceValue:40000,priceLabel:"40000"})]),[]);
});
test("favourite tracking ignores newly saved entries and tracks later drops",()=>{
  const p=property();
  assert.deepEqual(detectChanges([], [p],{newMatches:false}),[]);
  const later=property({priceValue:8000000,priceLabel:"80 L"});
  assert.equal(detectChanges(snapshot([p]),[later],{newMatches:false})[0].kind,"drop");
});

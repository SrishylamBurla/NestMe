import test from "node:test";
import assert from "node:assert/strict";
import { buildPropertyMapQuery, buildPropertySearchQuery, MapQueryError } from "../src/lib/propertyMapQuery.js";
import { normalizeSavedCriteria, criteriaURL } from "../src/lib/savedSearchCriteria.js";
import { aliasExploreHref, readExploreURL, exploreHref, exploreParams, buildExploreRequest, withArea, withoutArea, validMapLocation, resultPage, explorerPrice, titleForCriteria } from "../src/lib/unifiedExplore.js";

const area={north:17.7,south:17.1,east:78.8,west:78.1};
const query=(s)=>new URLSearchParams(s);
test("home villa links select villas only, without default map bounds",()=>{
  const state=readExploreURL("propertyType=villa");
  assert.equal(state.criteria.propertyType,"villa");
  assert.equal(state.view,"list");
  assert.equal(titleForCriteria(state.criteria),"Villas");
  const {query:filter,bounds}=buildExploreRequest(exploreParams(state.criteria));
  assert.deepEqual(filter.propertyType,{$in:["villa"]});
  assert.equal(bounds,null);
  assert.equal(filter["location.lat"],undefined);
});
test("legacy list and search links preserve multiple filters, page and explicit view",()=>{
  const href=aliasExploreHref({propertyType:"villa",listingType:"rent",beds:["2","3"],page:"2",q:"KPHB & Co"});
  const {criteria,page,view,error}=readExploreURL(href.split("?")[1]);
  assert.equal(error,"");
  assert.equal(criteria.beds,"2,3");
  assert.equal(criteria.q,"KPHB & Co");
  assert.equal(criteria.listingType,"rent");
  assert.equal(criteria.propertyType,"villa");
  assert.equal(page,2);
  assert.equal(view,"list");
});
test("list, map and split all retain identical criteria and pagination",()=>{
  const criteria={propertyType:"villa",listingType:"sale",city:"Hyderabad",maxPrice:"10000000",sort:"priceLow"};
  const states=["list","map","split"].map(view=>readExploreURL(exploreHref(criteria,{page:3,view}).split("?")[1]));
  const requests=states.map(state=>buildExploreRequest(exploreParams(state.criteria,{page:state.page})));
  assert.deepEqual(requests[0], requests[1]);
  assert.deepEqual(requests[1], requests[2]);
  assert.equal(requests[0].skip,24);
  assert.equal(requests[0].limit,12);
});
test("spatial search is opt-in and clearing it retains all other filters",()=>{
  const filters={propertyType:"villa",listingType:"rent",city:"Hyderabad"};
  const spatial=withArea(filters,area);
  const scoped=buildExploreRequest(exploreParams(spatial));
  assert.deepEqual(scoped.bounds,area);
  assert.equal(scoped.query["location.lat"].$gte,area.south);
  assert.deepEqual(withoutArea(spatial),filters);
  assert.equal(readExploreURL(exploreHref(spatial,{view:"list"}).split("?")[1]).view,"list");
});
test("existing map API retains mandatory bounds and same filtering",()=>{
  assert.throws(()=>buildPropertyMapQuery(query("propertyType=villa")),MapQueryError);
  const params=query({...area,propertyType:"villa",beds:"2,5+",minPrice:"5000",q:"a.*"});
  const old=buildPropertyMapQuery(params);
  const next=buildPropertySearchQuery(params);
  assert.deepEqual(old,next);
});
test("unbounded searches allow all public listings and escape text",()=>{
  const {query:filter}=buildExploreRequest(query("q=a.*&propertyType=villa&beds=5%2B"));
  assert.equal(filter.approvalStatus,"approved");
  assert.equal(filter.listingStatus,"available");
  assert.equal(filter["location.lat"],undefined);
  assert.ok(filter.$and.some(clause=>clause.$or?.some(c=>c.title?.$regex==="a\\.\\*")));
});
test("invalid filters, partial map bounds, forged sort and invalid pages are rejected",()=>{
  for(const input of ["north=17","north=&south=1&east=2&west=3","propertyType=invalid","sort=constructor","page=0","page=1001","page=1.2","minPrice=10&maxPrice=1","polygon=[]"]){
    assert.notEqual(readExploreURL(input).error,"");
  }
});
test("saved non-map and existing map searches restore the intended scope",()=>{
  const criteria=normalizeSavedCriteria({propertyType:"villa",listingType:"lease"});
  assert.deepEqual(criteria,{listingType:"lease",propertyType:"villa"});
  assert.equal(readExploreURL(criteriaURL(criteria).split("?")[1]).view,"list");
  assert.equal(readExploreURL(criteriaURL({...area,propertyType:"villa"}).split("?")[1]).view,"split");
});
test("one response preserves unmapped properties and only counts valid page pins",()=>{
  const props=[
    {_id:"a",location:{lat:17.4,lng:78.5},images:[{url:"a"},{url:"b"}]},
    {_id:"b",location:{lat:null,lng:78.5}},
    {_id:"c",location:{lat:0,lng:0}},
    {_id:"d",location:{lat:91,lng:78}},
  ];
  const page=resultPage(props,27,2);
  assert.equal(page.totalPages,3);
  assert.equal(page.mappedOnPage,1);
  assert.deepEqual(page.properties.map(p=>p._id),["a","b","c","d"]);
  assert.equal(page.properties[0].images.length,1);
  assert.equal(validMapLocation({lat:"17",lng:78}),false);
});
test("legacy price mismatches show confirm price, never a misleading map pin amount",()=>{
  assert.equal(explorerPrice({priceLabel:"1 Cr",priceValue:1000000}),"Confirm price");
  assert.equal(explorerPrice({priceLabel:"85 L",priceValue:8500000}),"₹85 L");
});

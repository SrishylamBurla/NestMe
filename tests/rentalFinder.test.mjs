import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRentalCriteria, buildRentalSearch, buildComparableQuery, rentalEvidence, askingPrice, interpretRentalPrompt, RentalFinderError } from "../src/lib/rentalFinder.js";

const now = new Date("2026-12-17T10:00:00Z");
const sale = { _id:"sale",title:"Buy",listingType:"sale",approvalStatus:"approved",listingStatus:"available",propertyType:"apartment",city:"Hyderabad",state:"Telangana",address:"Tellapur",areaSqFt:1200,beds:2,furnishing:"semi",priceValue:8000000,priceLabel:"80 lakh" };
const rent = (id, p, extra={}) => ({ ...sale,_id:String(id),title:"Rental "+id,listingType:"rent",priceValue:p,priceLabel:String(p),createdAt:"2026-11-12T10:00:00Z",...extra });

test("purchase search applies only public available sale filters and escaped exact city",()=>{
  const {query,criteria,limit,skip}=buildRentalSearch(new URLSearchParams({city:"Hyderabad",state:"Telangana",locality:"Tellapur.*",propertyType:"villa",beds:"3",maxPrice:"1.2 cr",page:"2",listingType:"rent"}));
  assert.equal(query.listingType,"sale");assert.equal(query.approvalStatus,"approved");assert.equal(query.listingStatus,"available");
  assert.equal(query.propertyType,"villa");assert.equal(query.beds,3);assert.equal(query.priceValue.$lte,12000000);
  assert.equal(criteria.maxPrice,"12000000");assert.equal(limit,6);assert.equal(skip,6);
  assert.equal(query.city.test("New Hyderabad"),false);assert.equal(query.city.test("hyderabad"),true);
  assert.equal(query.address.test("TellapurZZ"),false);assert.equal(query.address.test("Tellapur.*"),true);
});
test("filters reject missing city, invalid types, query operators and bad prices",()=>{
  for(const raw of [{},{city:"Hyderabad",propertyType:"plot"},{city:"Hyderabad",maxPrice:"-1"},{city:"Hyderabad",beds:"20"},{city:{$ne:null}},{city:"Hyderabad",maxPrice:"NaN"}]) assert.throws(()=>normalizeRentalCriteria(raw),RentalFinderError);
  assert.throws(()=>buildRentalSearch(new URLSearchParams({city:"Hyderabad",page:"101"})),RentalFinderError);
});
test("bedroom filter excludes commercial unless commercial explicitly selected",()=>{
  assert.deepEqual(buildRentalSearch(new URLSearchParams({city:"Hyderabad",beds:"2"})).query.propertyType,{$in:["apartment","villa"]});
  assert.equal(normalizeRentalCriteria({city:"Hyderabad",propertyType:"commercial",beds:"2"}).beds,"");
});
test("price labels and values must agree",()=>{
  assert.equal(askingPrice(sale),8000000);
  assert.equal(askingPrice({...sale,priceValue:1000000}),null);
  assert.equal(askingPrice({...sale,priceLabel:"Negotiable"}),null);
  assert.equal(askingPrice({...sale,priceLabel:""}),8000000);
});
test("comparable filter is constrained by location, age, type, furnishing, area and bedroom count",()=>{
  const q=buildComparableQuery(sale,now);
  assert.equal(q.listingType,"rent"); assert.equal(q.approvalStatus,"approved"); assert.equal(q.listingStatus,"available");assert.equal(q.propertyType,"apartment");assert.equal(q.beds,2);assert.equal(q.furnishing,"semi");assert.equal(q.address.test("Tellapur Road"),false);
  assert.deepEqual(q.areaSqFt,{$gte:900,$lte:1500});assert.equal(+q.createdAt.$gte,+now-180*86400000);
  assert.equal(buildComparableQuery({...sale,address:""},now),null);
});
test("three distinct valid rental asks give conditional median and gross yield",()=>{
  const evidence=rentalEvidence(sale,[rent(1,20000),rent(2,25000),rent(3,30000)],now);
  assert.equal(evidence.count,3);assert.equal(evidence.median,25000);assert.equal(evidence.min,20000);assert.equal(evidence.max,30000);assert.equal(evidence.grossYieldPct,3.75);assert.equal(evidence.reason,"");
});
test("even median and yield unavailable on conflicting sale price",()=>{
  const evidence=rentalEvidence({...sale,priceLabel:"1 cr"},[rent(1,18000),rent(2,22000),rent(3,26000),rent(4,30000)],now);
  assert.equal(evidence.median,24000);assert.equal(evidence.saleAsk,null);assert.equal(evidence.grossYieldPct,null);
});
test("different, stale, duplicate, unavailable and inconsistent rentals are rejected",()=>{
  const evidence=rentalEvidence(sale,[
    rent(1,20000), rent(2,22000),
    rent(3,23000,{title:"Rental 1"}),rent(1,23000),
    rent(4,23000,{address:"Other"}),rent(5,23000,{city:"Mumbai"}),rent(6,23000,{state:"Maharashtra"}),
    rent(7,23000,{propertyType:"villa"}),rent(8,23000,{beds:3}),rent(9,23000,{areaSqFt:1700}),
    rent(10,23000,{furnishing:"full"}),rent(11,23000,{createdAt:"2026-01-01"}),rent(12,23000,{listingStatus:"rented"}),
    rent(13,23000,{approvalStatus:"pending"}),rent(14,23000,{listingType:"lease"}),rent(15,23000,{priceLabel:"90000"}),
    rent(16,23000,{createdAt:"invalid"}),rent(17,23000,{createdAt:"2026-12-18"}),
  ],now);
  assert.equal(evidence.count,2);assert.equal(evidence.median,null);assert.equal(evidence.grossYieldPct,null);assert.equal(evidence.comparables.length,2);
});
test("unknown property data cannot produce evidence and capped sample stays bounded",()=>{
  assert.equal(rentalEvidence({...sale,beds:0},[rent(1,30000)],now).count,0);
  const result=rentalEvidence(sale,Array.from({length:40},(_,i)=>rent(i,20000+i*100)),now);
  assert.equal(result.count,30);assert.equal(result.capped,true);assert.equal(result.comparables.length,5);
});
test("basic prompt interpretation extracts explicit region, type, bedrooms, lakh and crore",()=>{
  assert.deepEqual(interpretRentalPrompt("2 BHK apartments in Hyderabad under 80 lakh"),{city:"Hyderabad",state:"",locality:"",propertyType:"apartment",beds:"2",maxPrice:"8000000"});
  const c=interpretRentalPrompt("Villas in Tellapur, Hyderabad under 2 crore");
  assert.equal(c.city,"Hyderabad");assert.equal(c.locality,"Tellapur");assert.equal(c.maxPrice,"20000000");
  assert.equal(interpretRentalPrompt("Commercial property under 1 cr").city,"");
  assert.throws(()=>interpretRentalPrompt("Plots in Hyderabad"),RentalFinderError);
});

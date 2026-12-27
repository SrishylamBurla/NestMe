import test from "node:test";
import assert from "node:assert/strict";
import {normalizeLocation,isValidLocation,normalizePrice,parsePriceLabel,propertyFormData,normalizeListingPrice,normalizeListingDetails,calculatedUnitPrice,validatePropertyForm} from "../src/lib/propertyValidation.js";
test("location accepts numbers and form strings",()=>assert.deepEqual(normalizeLocation("17.385","78.48"),{lat:17.385,lng:78.48}));
test("reject invalid locations",()=>{for(const p of [[null,78],["",78],[17,undefined],[91,78],[17,181],[0,0],["NaN",78]])assert.throws(()=>normalizeLocation(...p));});
test("accept valid zero on one axis",()=>assert.equal(isValidLocation({lat:0,lng:20}),true));
test("Indian label parsing",()=>{assert.equal(parsePriceLabel("1.00cr"),10000000);assert.equal(parsePriceLabel("85Lakhs"),8500000);assert.equal(parsePriceLabel("₹40,000"),40000);});
test("reject mismatch and invalid prices",()=>{assert.throws(()=>normalizePrice("1.00cr",1000000));assert.throws(()=>normalizePrice("",0));assert.equal(normalizePrice("1 Cr",10000000).priceValue,10000000);});
test("form preserves coordinates, price, and image contract",()=>{const data=propertyFormData({lat:17.4,lng:78.4,priceLabel:"85 Lakhs",priceValue:"8500000",areaSqFt:"1000",propertyType:"apartment",listingType:"sale",amenities:["pool"]},[{url:"https://example.com/a.jpg"}]);assert.equal(data.get("lat"),"17.4");assert.equal(data.get("lng"),"78.4");assert.equal(data.get("amenities[]"),"pool");assert.equal(JSON.parse(data.get("images")).url,"https://example.com/a.jpg");});

const plot = {lat:17.4,lng:78.4,priceLabel:"80L",priceValue:"8000000",areaSqFt:"9600",propertyType:"plot",listingType:"sale",beds:"2",baths:"2",furnishing:"full",pricePerSqFt:"9600"};
test("plot removes irrelevant room counts and recomputes forged unit price",()=>{
 const data = propertyFormData(plot);
 assert.equal(data.get("pricePerSqFt"),"833.33");
 assert.equal(data.get("beds"),"0"); assert.equal(data.get("baths"),"0"); assert.equal(data.get("furnishing"),"none");
 assert.equal(plot.beds,"2");
});
test("commercial property retains bathrooms but no bedrooms",()=>{
 const result=validatePropertyForm({...plot,propertyType:"commercial"});
 assert.equal(result.beds,0);assert.equal(result.baths,2);assert.equal(result.furnishing,"full");
});
test("write validation rejects malformed or absent area and invalid room counts",()=>{
 for(const areaSqFt of ["",null,0,-1,"2e3","1.001",Infinity]) assert.throws(()=>validatePropertyForm({...plot,areaSqFt}));
 for(const baths of ["0.5",-1,"x"]) assert.throws(()=>normalizeListingDetails({...plot,propertyType:"villa",baths},8000000));
 assert.equal(calculatedUnitPrice(100,0),"");
});
test("price labels and rupee amounts agree to paise; blank derives valid label",()=>{
 for(const label of ["negotiable","8L","8,00,00,0"]) assert.throws(()=>normalizeListingPrice(label,8000000));
 for(const value of ["1e6","1.001",0,-2]) assert.throws(()=>normalizeListingPrice("",value));
 assert.equal(normalizeListingPrice("",8000000).priceLabel,"80,00,000");
 assert.equal(normalizeListingPrice("₹80 Lakhs",8000000).priceValue,8000000);
});
test("listing details reject unsupported type, purpose and availability",()=>{
 for(const field of ["propertyType","listingType","listingStatus"]) assert.throws(()=>validatePropertyForm({...plot,[field]:"other"}));
});

import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { listingPayload, applyListingPayload } from "../src/lib/propertyListPayload.js";
import { buildPropertySearchQuery } from "../src/lib/propertyMapQuery.js";
const model = mongoose.model("TestCompactProperty", new mongoose.Schema({ images: [{url:String}], title:String, description:String, agent:mongoose.Schema.Types.ObjectId }));
test("legacy requests retain full fields and agent population",()=>{
 for (const input of ["","card=0","card=yes"]) {
  const options=listingPayload(new URLSearchParams(input));
  assert.equal(options.photoLimit,null);
  assert.equal(options.populateAgent,true);
  for (const key of ["description","amenities","owner","agent","images"]) assert.ok(options.fields.split(" ").includes(key));
  const q=applyListingPayload(model.find(),options);
  assert.equal(q.projection().images,1);
  assert.ok(q.getPopulatedPaths().includes("agent"));
 }
});
test("compact MongoDB projection keeps card/filter and map fields and caps photos",()=>{
 const options=listingPayload(new URLSearchParams("card=1"));
 const q=applyListingPayload(model.find(),options), projection=q.projection();
 assert.deepEqual(projection.images,{$slice:3});
 assert.deepEqual(q.getPopulatedPaths(),[]);
 for(const key of ["title","listingType","propertyType","location","city","address","beds","areaSqFt","priceValue","priceLabel","approvalStatus","listingStatus"])assert.equal(projection[key],1,key);
 for(const key of ["description","amenities","owner","agent","facing"])assert.equal(projection[key],undefined,key);
});
test("compact requests preserve the same eligibility, query and sort",()=>{
 const params=new URLSearchParams("listingType=sale&propertyType=plot&limit=12");
 const first=buildPropertySearchQuery(params);
 params.set("card","1");
 assert.deepEqual(buildPropertySearchQuery(params),first);
 assert.equal(first.query.approvalStatus,"approved");
 assert.equal(first.query.listingStatus,"available");
});

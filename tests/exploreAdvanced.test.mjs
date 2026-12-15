import test from "node:test";
import assert from "node:assert/strict";
import {parseLocalities,localityBounds,localityCondition} from "../src/lib/exploreLocalities.js";
import {groupProjectedPoints} from "../src/lib/exploreClusters.js";
import {buildPropertyMapQuery,MapQueryError} from "../src/lib/propertyMapQuery.js";
const a={city:"Hyderabad",state:"Telangana",address:"KPHB"};
const b={city:"Hyderabad",state:"Telangana",address:"Tellapur"};
const make=(raw)=>buildPropertyMapQuery(new URLSearchParams({north:17.7,south:17.1,east:78.8,west:78.1,localities:raw,listingType:"sale"}));
test("multiple localities OR together and retain existing sale filter",()=>{
  const {query}=make(JSON.stringify([a,b]));
  assert.deepEqual(query.listingType,{$in:["sale"]});
  const clause=query.$and.find(c=>c.$or?.some(x=>x.address));
  assert.equal(clause.$or.length,2);
  assert.equal(clause.$or[0].address.$regex,"^KPHB$");
  assert.equal(clause.$or[1].address.$regex,"^Tellapur$");
});
test("city-wide location omits address and escapes regex",()=>{
  assert.deepEqual(localityCondition(parseLocalities(JSON.stringify([{...a,city:"A.*",address:""}]))),{$or:[{city:{$regex:"^A\\.\\*$",$options:"i"},state:{$regex:"^Telangana$",$options:"i"}}]});
});
test("deduplicates and rejects malformed, excessive and injected locations",()=>{
  assert.equal(parseLocalities(JSON.stringify([a,a])).length,1);
  for(const raw of ["oops","{}",JSON.stringify([{...a,city:{$ne:null}}]),JSON.stringify(Array(9).fill(a))])assert.throws(()=>make(raw),MapQueryError);
});
test("locality bounds cover selected areas and pad single points",()=>{
  const result=localityBounds([{bounds:{north:17.4,south:17.4,east:78.4,west:78.4}},{bounds:{north:17.5,south:17.5,east:78.5,west:78.5}}]);
  assert.ok(result.north>17.5&&result.south<17.4&&result.east>78.5&&result.west<78.4);
  assert.equal(localityBounds([]),null);
});
test("cluster overlapping and identical markers, keep far markers",()=>{
  const points=[{x:1,y:1,id:1},{x:50,y:1,id:2},{x:50,y:1,id:3},{x:200,y:200,id:4}];
  assert.deepEqual(groupProjectedPoints(points).map(g=>g.map(p=>p.id)),[[1,2,3],[4]]);
});
test("clusters merge across grid boundaries and split at higher pixel distances",()=>{
  assert.equal(groupProjectedPoints([{x:77,y:77},{x:79,y:79}]).length,1);
  assert.equal(groupProjectedPoints([{x:77,y:77},{x:200,y:200}]).length,2);
});

import test from "node:test";
import assert from "node:assert/strict";
import { resolveMapProvider, rasterTileOptions, openFreeMapOptions } from "../src/lib/mapProvider.js";
import { projectMapPoint, googleBoundsToCriteria, polygonBounds } from "../src/lib/googleMapGeometry.js";

test("OpenFreeMap is the default, even when old paid-provider keys remain",()=>{
  for (const config of [
    resolveMapProvider({mode:"production"}),
    resolveMapProvider({googleKey:"old-google",maptilerKey:"old-maptiler"}),
    resolveMapProvider({provider:" OpenFreeMap ", mode:"production"}),
  ]) {
    assert.deepEqual(config,{provider:"openfreemap",style:"liberty"});
    assert.equal(rasterTileOptions(config),null);
    const vector=openFreeMapOptions(config);
    assert.equal(vector.style,"https://tiles.openfreemap.org/styles/liberty");
    assert.match(vector.attributionControl.customAttribution,/OpenMapTiles/);
    assert.match(vector.attributionControl.customAttribution,/OpenStreetMap/);
    assert.equal(vector.interactive,false);
  }
});
test("only supported styles are accepted, not arbitrary URLs",()=>{
  assert.equal(openFreeMapOptions(resolveMapProvider({openFreeMapStyle:" DARK "})).style,"https://tiles.openfreemap.org/styles/dark");
  assert.equal(openFreeMapOptions(resolveMapProvider({openFreeMapStyle:"https://other.example/style"})).style,"https://tiles.openfreemap.org/styles/liberty");
  assert.equal(openFreeMapOptions(resolveMapProvider({provider:"google",googleKey:"x"})),null);
  assert.equal(openFreeMapOptions(resolveMapProvider({provider:"unsupported"})),null);
});
test("Google browser key is used only for Google Maps, never a raster URL",()=>{
  const config=resolveMapProvider({provider:"google",googleKey:" sample "});
  assert.deepEqual(config,{provider:"google",key:"sample"});
  assert.equal(rasterTileOptions(config),null);
});
test("MapTiler authorized raster template includes attribution, restricted referrer, encoded key",()=>{
  const config=resolveMapProvider({provider:"maptiler",maptilerKey:"test+key"});
  const opts=rasterTileOptions(config);
  assert.equal(opts.url,"https://api.maptiler.com/maps/streets-v4/256/{z}/{x}/{y}.png?key=test%2Bkey");
  assert.match(opts.attribution,/MapTiler/);
  assert.match(opts.attribution,/OpenStreetMap/);
  assert.equal(opts.referrerPolicy,"strict-origin-when-cross-origin");
});
test("OSM public raster server is never a production fallback",()=>{
  for(const mode of ["production","test"])assert.equal(rasterTileOptions(resolveMapProvider({provider:"osm-development",mode})),null);
  assert.match(rasterTileOptions(resolveMapProvider({provider:"osm-development",mode:"development"})).url,/tile\.openstreetmap\.org/);
});
test("missing selected key does not silently switch providers",()=>{
  assert.ok(resolveMapProvider({provider:"maptiler",googleKey:"x"}).error);
  assert.ok(resolveMapProvider({provider:"google",maptilerKey:"x"}).error);
  assert.ok(resolveMapProvider({provider:"unsupported"}).error);
});
test("Mercator projection stays finite at high latitudes and scales with zoom",()=>{
  assert.deepEqual(projectMapPoint({lat:0,lng:0},0),{x:128,y:128});
  const a=projectMapPoint({lat:17.385,lng:78.48},12), b=projectMapPoint({lat:17.385,lng:78.48},13);
  assert.equal(b.x,a.x*2);assert.equal(b.y,a.y*2);
  assert.ok(Number.isFinite(projectMapPoint({lat:90,lng:180},10).y));
});
test("Google viewport preserves antimeridian bounds and rejects incomplete bounds",()=>{
  assert.deepEqual(googleBoundsToCriteria({toJSON:()=>({north:20,south:10,east:-170,west:170})}),{north:20,south:10,east:-170,west:170});
  assert.throws(()=>googleBoundsToCriteria(null));
  assert.throws(()=>googleBoundsToCriteria({north:10,south:20,east:80,west:70}));
});
test("drawn area retains exact point bounds and rejects zero-area polygons",()=>{
  assert.deepEqual(polygonBounds([[17,78],[18,78],[17,79]]),{north:18.00001,south:16.99999,east:79.00001,west:77.99999});
  assert.throws(()=>polygonBounds([[17,78],[17,78],[17,78]]));
  assert.throws(()=>polygonBounds([[17,78],[18,79],[19,80]]));
});

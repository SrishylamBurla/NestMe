import test from "node:test";
import assert from "node:assert/strict";
import { MAP_LOAD_TIMEOUT_MS, MAP_ERROR_LIMIT, MAP_ERROR_WINDOW_MS, trackMapError } from "../src/lib/mapLoadHealth.js";

test("403, 401 and throttling failures stop the provider immediately", () => {
  for (const status of [401,403,429]) assert.equal(trackMapError([], { status }, 1).failed,true);
  assert.equal(trackMapError([], { statusCode:"403" }, 1).failed,true);
});
test("a transient tile failure does not disable the complete map", () => {
  let history=[];
  for(let i=0;i<MAP_ERROR_LIMIT;i++) {
    const result=trackMapError(history,{status:503},i+1);
    history=result.history;
    assert.equal(result.failed,i===MAP_ERROR_LIMIT-1);
  }
});
test("old error events expire so a healthy map stays available", () => {
  const history=[1,2,3];
  const result=trackMapError(history,{},MAP_ERROR_WINDOW_MS+4);
  assert.deepEqual(result.history,[MAP_ERROR_WINDOW_MS+4]);
  assert.equal(result.failed,false);
  assert.equal(MAP_LOAD_TIMEOUT_MS,20_000);
});

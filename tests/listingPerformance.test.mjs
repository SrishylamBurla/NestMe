import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listingLoader, responsiveUpload } from "../src/lib/listingImage.js";

const src = "https://res.cloudinary.com/demo/image/upload/v123/NestMe/a.jpg";
test("listing renditions cap requested size and preserve the version and full source", () => {
  assert.ok(responsiveUpload(src));
  assert.equal(
    listingLoader({ src, width: 640 }),
    "https://res.cloudinary.com/demo/image/upload/c_limit,w_640,q_auto,f_auto/v123/NestMe/a.jpg",
  );
  assert.match(listingLoader({ src, width: 3840 }), /w_2048,/);
  assert.equal(listingLoader({ src, width: -1 }), src);
});
test("external, signed, transformed and non-photo URLs pass through unchanged", () => {
  for (const url of [
    src.replace(".com/", ".com.example.org/"),
    src.replace("/v123/", "/s--signature--/v123/"),
    src.replace("/v123/", "/w_60/v123/"),
    src + "?token=x",
    src.replace(".jpg", ".svg"),
    "/search/e1.jpg",
  ]) {
    assert.equal(responsiveUpload(url), false);
    assert.equal(listingLoader({ src: url, width: 256 }), url);
  }
});
test("icon subset stays under 150 KiB and is referenced by the primary stylesheet", () => {
  const font = readFileSync(
    new URL("../public/fonts/nestme-symbols-v1.woff2", import.meta.url),
  );
  assert.equal(font.subarray(0, 4).toString(), "wOF2");
  assert.ok(font.length < 150 * 1024);
  const css = readFileSync(
    new URL("../src/app/material-symbols.css", import.meta.url),
    "utf8",
  );
  assert.ok(css.includes("/fonts/nestme-symbols-v1.woff2"));
});

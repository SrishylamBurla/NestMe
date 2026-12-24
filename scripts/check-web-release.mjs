// Check a running production build without credentials or database writes.
const site = new URL(process.argv[2] || "http://localhost:3000").origin;
let failures = 0;
async function check(path, verify) {
  try {
    const res = await fetch(site + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    if (!(await verify(res))) throw new Error("unexpected response");
    console.log("PASS", path);
  } catch (error) {
    failures++;
    console.error("CHECK", path, error.message);
  }
}
for (const path of [
  "/",
  "/explore",
  "/register",
  "/login",
  "/saved-searches",
  "/add-property",
  "/notifications",
  "/admin/property-quality",
]) {
  await check(path, async (r) => {
    const html = await r.text();
    if (!html.includes("<html") || html.includes("Internal Server Error"))
      return false;
    if (path === "/" || path === "/explore")
      return html.includes('rel="canonical"');
    return /name="robots" content="noindex/.test(html);
  });
}
await check("/fonts/nestme-symbols-v1.woff2", async (r) => {
  const bytes = Buffer.from(await r.arrayBuffer());
  return bytes.length < 150 * 1024 && bytes.toString("ascii", 0, 4) === "wOF2";
});
await check("/robots.txt", async (r) => /user-agent:/i.test(await r.text()));
await check("/sitemap.xml", async (r) =>
  /<(urlset|sitemapindex)\b/.test(await r.text()),
);
await check(
  "/api/health",
  async (r) =>
    r.headers.get("cache-control")?.includes("no-store") &&
    (await r.json()).status === "ok",
);
for (const path of ["/api/admin/operations", "/api/admin/property-quality"]) {
  try {
    const r = await fetch(site + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    if (r.status !== 401) throw Error("Expected 401, got " + r.status);
    console.log("PASS", path, "requires sign-in");
  } catch (e) {
    failures++;
    console.error("CHECK", path, e.message);
  }
}
if (failures) process.exitCode = 1;

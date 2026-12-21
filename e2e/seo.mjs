/** Verify initial HTML independently of JavaScript and crawler rendering. */
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const base = new URL(process.argv[2] ?? "http://localhost:3000");
const origin = "https://atlas.subhajithait.com";
async function get(path, status = 200) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, status, path);
  if (status === 200)
    assert.doesNotMatch(response.headers.get("x-robots-tag") ?? "", /noindex/i);
  return response;
}

const robots = await (await get("/robots.txt")).text();
assert.match(robots, /User-Agent: \*\s+Allow: \/\s/i);
assert.match(
  robots,
  /User-Agent: GPTBot\s+User-Agent: ClaudeBot\s+Disallow: \//i,
);
assert.ok(robots.includes("Sitemap: " + origin + "/sitemap.xml"));
const sitemap = await get("/sitemap.xml");
assert.match(sitemap.headers.get("content-type"), /xml/);
const xml = new JSDOM(await sitemap.text(), { contentType: "application/xml" })
  .window.document;
assert.equal(
  xml.documentElement.namespaceURI,
  "http://www.sitemaps.org/schemas/sitemap/0.9",
);
const urls = Array.from(
  xml.querySelectorAll("urlset > url > loc"),
  (n) => n.textContent,
);
assert.deepEqual(urls, [origin + "/", origin + "/guide"]);
const titles = new Set(),
  descriptions = new Set();
for (const url of urls) {
  const path = new URL(url).pathname;
  const d = new JSDOM(await (await get(path)).text(), { url }).window.document;
  const one = (selector) => {
    const nodes = d.querySelectorAll(selector);
    assert.equal(nodes.length, 1, selector);
    return nodes[0];
  };
  const meta = (key) =>
    one('meta[name="' + key + '"],meta[property="' + key + '"]').content;
  assert.equal(d.documentElement.lang, "en");
  assert.equal(one("link[rel=canonical]").href, url);
  assert.equal(new URL(meta("og:url")).href, url);
  assert.match(meta("robots"), /^index, follow, max-image-preview:large$/);
  const description = meta("description");
  assert.ok(one("title").textContent && description);
  titles.add(d.title);
  descriptions.add(description);
  for (const prefix of ["og", "twitter"]) {
    assert.equal(meta(prefix + ":title"), d.title);
    assert.equal(meta(prefix + ":description"), description);
    assert.equal(meta(prefix + ":image"), origin + "/bengaluru-atlas.jpg");
    assert.ok(meta(prefix + ":image:alt"));
  }
  assert.equal(meta("twitter:card"), "summary_large_image");
  const graph = JSON.parse(
    one('script[type="application/ld+json"]').textContent,
  );
  assert.equal(graph["@context"], "https://schema.org");
  const nodes = graph["@graph"];
  const page = nodes.find((n) => n["@type"] === "WebPage");
  assert.equal(page.url, url);
  assert.equal(page.name, d.title);
  assert.equal(page.description, description);
  const heading = one("h1").textContent;
  assert.match(heading, /Bengaluru/);
  assert.match(d.querySelector("main").textContent, /simulated/);
  const links = Array.from(d.links, (a) => a.href);
  assert.ok(links.includes(origin + (path === "/" ? "/guide" : "/")));
  for (const link of links)
    if (new URL(link).origin === origin) assert.ok(urls.includes(link));
  for (const img of d.images) assert.ok(img.alt && img.width && img.height);
  console.log(
    JSON.stringify({
      path,
      title: d.title,
      heading,
      description,
      canonical: url,
      robots: meta("robots"),
      image: meta("og:image"),
      links,
      types: nodes.map((n) => n["@type"]),
    }),
  );
}
assert.equal(titles.size, 2);
assert.equal(descriptions.size, 2);
const mobile = await get("/bengaluru-atlas-768.webp");
assert.equal(mobile.headers.get("content-type"), "image/webp");
const photo = await get("/bengaluru-atlas.jpg");
assert.equal(photo.headers.get("content-type"), "image/jpeg");
assert.ok((await photo.arrayBuffer()).byteLength > 0);
const missing = new JSDOM(
  await (await get("/atlas-missing-seo-test", 404)).text(),
).window.document;
assert.ok(missing.querySelector("meta[name=robots][content*=noindex]"));
assert.ok(!missing.querySelector("link[rel=canonical]"));
assert.ok(missing.querySelector('a[href="/guide"]'));
console.log(
  "Passed source, metadata, link graph, sitemap, robots, image and 404 checks.",
);

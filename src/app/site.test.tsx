import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import robots from "./robots";
import { origin, pageMetadata, PageSchema } from "./site";
import sitemap from "./sitemap";

describe("Public discovery", () => {
  it("publishes only the two canonical pages and distinguishes training bots", () => {
    expect(origin).toBe("https://atlas.subhajithait.com");
    expect(sitemap()).toEqual([
      { url: `${origin}/` },
      { url: `${origin}/guide` },
    ]);
    expect(robots()).toEqual({
      rules: [
        { userAgent: "*", allow: "/" },
        { userAgent: ["GPTBot", "ClaudeBot"], disallow: "/" },
      ],
      sitemap: `${origin}/sitemap.xml`,
    });
  });

  it("distinguishes the guide from the interactive experience", () => {
    expect(pageMetadata("/").title).not.toBe(pageMetadata("/guide").title);
    expect(pageMetadata("/").description).not.toBe(
      pageMetadata("/guide").description,
    );
  });

  it.each(["/", "/guide"] as const)(
    "aligns previews and server-rendered JSON-LD for %s",
    (path) => {
      const metadata = pageMetadata(path);
      const url = origin + path;
      const preview = {
        title: metadata.title,
        description: metadata.description,
        images: [
          expect.objectContaining({ url: `${origin}/bengaluru-atlas.jpg` }),
        ],
      };
      expect(metadata.alternates?.canonical).toBe(url);
      expect(metadata.openGraph).toMatchObject({ ...preview, url });
      expect(metadata.twitter).toMatchObject({
        ...preview,
        card: "summary_large_image",
      });
      const html = renderToStaticMarkup(<PageSchema path={path} />);
      const doc = new DOMParser().parseFromString(html, "text/html");
      const script = doc.querySelector('script[type="application/ld+json"]');
      const graph = JSON.parse(script?.textContent ?? "")["@graph"];
      expect(graph.at(-1)).toMatchObject({
        "@type": "WebPage",
        name: metadata.title,
        description: metadata.description,
        url,
        isPartOf: { "@id": `${origin}/#website` },
        about: { "@id": `${origin}/#app` },
      });
      if (path === "/") {
        expect(graph[0]).toMatchObject({
          "@type": "WebSite",
          "@id": `${origin}/#website`,
        });
        expect(graph[1]).toMatchObject({
          "@type": "WebApplication",
          "@id": `${origin}/#app`,
        });
      }
    },
  );
});

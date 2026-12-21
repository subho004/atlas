import type { Metadata } from "next";

export const origin = "https://atlas.subhajithait.com";

const pages = {
  "/": {
    title: "Atlas | Explore Bengaluru in 3D",
    description:
      "Fly over Bengaluru or walk its streets in Atlas. Search for places, explore neighbourhoods from HSR Layout to Whitefield and take on missions in your browser.",
  },
  "/guide": {
    title: "Atlas player guide | How to explore Bengaluru in 3D",
    description:
      "Learn how to find a place in Atlas, switch between flying and walking, change your camera view and understand what the Bengaluru simulation shows.",
  },
};

type PagePath = keyof typeof pages;

const image = {
  url: `${origin}/bengaluru-atlas.jpg`,
  width: 1440,
  height: 810,
  alt: "A player flying above a Bengaluru neighbourhood beside a lake in Atlas",
};

export function pageMetadata(path: PagePath): Metadata {
  const url = origin + path;
  const page = pages[path];
  return {
    ...page,
    alternates: { canonical: url },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      ...page,
      type: "website",
      siteName: "Atlas",
      locale: "en_IN",
      url,
      images: [image],
    },
    twitter: { ...page, card: "summary_large_image", images: [image] },
  };
}

type PageSchemaProps = { path: PagePath };

export function PageSchema({ path }: PageSchemaProps) {
  const siteId = `${origin}/#website`;
  const appId = `${origin}/#app`;
  const home = [
    {
      "@type": "WebSite",
      "@id": siteId,
      name: "Atlas",
      url: `${origin}/`,
    },
    {
      "@type": "WebApplication",
      "@id": appId,
      name: "Atlas",
      url: `${origin}/`,
      description: pages["/"].description,
      image: image.url,
    },
  ];
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      ...(path === "/" ? home : []),
      {
        "@type": "WebPage",
        "@id": `${origin}${path}#page`,
        url: origin + path,
        name: pages[path].title,
        description: pages[path].description,
        isPartOf: { "@id": siteId },
        about: { "@id": appId },
      },
    ],
  };
  return (
    <script type="application/ld+json">
      {JSON.stringify(schema).replace(/</g, "\\u003c")}
    </script>
  );
}

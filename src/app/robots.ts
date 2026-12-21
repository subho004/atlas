import type { MetadataRoute } from "next";

import { origin } from "./site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      { userAgent: ["GPTBot", "ClaudeBot"], disallow: "/" },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}

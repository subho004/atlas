import type { MetadataRoute } from "next";

import { origin } from "./site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${origin}/` }, { url: `${origin}/guide` }];
}

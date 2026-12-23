# Next.js and React

- Nine HUD components subscribed to the whole store, so each scene sample re-rendered them, even when standing still. They now select named fields (`useAtlasFields`), and minute-level or boolean values where that is all they show.
- `viewBounds`, `ride` and `activity` keep their previous reference when equal (`steady.ts`).
- `page.tsx` preloads the eight data files the first view needs, so they download beside `Cesium.js`.
- The Cloudflare export now marks `/_next/static/*` immutable.
- Not done: code-splitting the panel and mission content (about 235 KB gzip in the largest chunk) and `reactCompiler`. Neither was profiled.

React render counts were not profiled, so no render-time figure is claimed.

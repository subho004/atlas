# Serving paths

Next App Router, React and Tailwind render an English document with locally served Geist fonts. The page prerenders Explorer controls, then hydrates and loads Cesium after interaction readiness. Canvas buildings, map selection and local missions have no HTML permalinks. The JS world must remain interactive. Server-rendered explanations can ship without waiting for GPU initialisation.

Normal Next builds enable Cache Components and serve validated SQLite search via a GET handler. scripts/build-cloudflare.ts copies source without tests or that handler, switches to a local static search index, exports HTML, stages public assets and security headers, then checks Workers Free limits. wrangler.jsonc serves out with 404-page handling. The deployed API 404 matches that export, not the Next server. No separate FastAPI server, authentication boundary or analytics tag was found in the public page path. Cloudflare account rules are outside this tree.

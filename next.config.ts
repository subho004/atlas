import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/radio/:track(canopy|terrace|afterglow|easy-lemon).mp3",
        headers: [{ key: "Cache-Control", value: "private, max-age=3600" }],
      },
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; worker-src 'self' blob:; connect-src 'self' blob: data:; img-src 'self' blob: data:; media-src 'self' blob: https:",
          },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "geolocation=(self), usb=(self), microphone=(), camera=()",
          },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // A string glob: the Cloudflare export serialises this config to JSON.
      "**/rapier3d-compat/dist/rapier.mjs": {
        condition: "browser",
        loaders: ["./scripts/rapier-wasm-loader.cjs"],
      },
    },
  },
};

export default nextConfig;

import type { NextConfig } from "next";

/** Which release this is. The page that is open compares it with the server's. */
const version = process.env.VERCEL_GIT_COMMIT_SHA ?? "local";

/** Folders of drawn pictures. No style sheet may name a file in them. */
const DRAWN = /\/(pictures|nights)\/.*\.webp$/;

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_VERSION: version },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // A household's copy, brought back from a file, is larger than the usual 1 MB.
    serverActions: { bodySizeLimit: "4mb" },
    // Going back to a page seen in the last minute shows it at once, without
    // asking the server. Every save drops what is remembered (`refresh()` in
    // its action), and so does a change from the other phone (`AutoRefresh`).
    staleTimes: { dynamic: 60 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // Drawn pictures come without the blurred preview, see the loader.
      "*.webp": [
        { condition: { query: "?file" }, type: "asset" },
        {
          condition: { path: DRAWN },
          loaders: ["./loaders/plain-picture.mjs"],
          as: "*.js",
        },
      ],
    },
  },
  async redirects() {
    // The Overview became part of Trip; saved links to it still open the trip.
    return [
      {
        source: "/s/:space/t/:trip/overview",
        destination: "/s/:space/t/:trip/board",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        // Always the newest worker, so a fix to it reaches every phone.
        source: "/:worker(sw.js|offline-sw.js|reminders-sw.js)",
        headers: [
          { key: "Cache-Control", value: "no-cache" },
          // Read by `checkConnection`, which asks for this file anyway.
          { key: "X-App-Version", value: version },
        ],
      },
      {
        source: "/:path*",
        headers: [
          // A space's key is part of its URL, so the URL must never be sent
          // to the sites people follow links to, or offered to crawlers.
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;

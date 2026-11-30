// File: web/next.config.ts
import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Parallel builders each set NEXT_DIST_DIR so concurrent dev servers do not share one .next folder. Unset in production.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // shared/ and adapters/ live one directory above web/ (the one-way dependency flow keeps them outside the app).
  experimental: { externalDir: true },
  outputFileTracingRoot: join(here, ".."),
  async rewrites() {
    return [{ source: "/api/census.json", destination: "/api/census" }];
  },
  // /app used to redirect inside the page, which the browser followed after hydration and logged "Failed to fetch RSC
  // payload" console errors on about 2 loads in 5 (verify milestone). A server redirect leaves no client work to fail.
  async redirects() {
    return [
      { source: "/app", destination: "/borrow", permanent: false },
      // W6: the evidence room and the tour replaced these pages; shared links land on the matching section.
      { source: "/census", destination: "/evidence#census", permanent: false },
      { source: "/proof", destination: "/evidence#proof", permanent: false },
      { source: "/status-truth", destination: "/evidence#status-truth", permanent: false },
      { source: "/demo", destination: "/tour", permanent: false },
      // W5: /borrow and /loans replaced these pages.
      { source: "/app/borrow", destination: "/borrow", permanent: false },
      { source: "/app/rescue", destination: "/loans", permanent: false },
      // W4: the loan page is the product; the old rescue page and the pledge page (with its ?borrower= invite link) land
      // on it, the pledge links at the backer seat.
      { source: "/rescue/:addr", destination: "/loan/:addr", permanent: false },
      { source: "/back/:addr", destination: "/loan/:addr#back", permanent: false },
      { source: "/app/pledge", has: [{ type: "query", key: "borrower", value: "(?<borrower>.+)" }], destination: "/loan/:borrower#back", permanent: false },
      { source: "/app/pledge", destination: "/loans?filter=backable", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default config;

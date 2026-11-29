// File: web/next.config.ts
import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

const config: NextConfig = {
  reactStrictMode: true,
  // shared/ and adapters/ live one directory above web/ (the one-way dependency flow keeps them outside the app).
  experimental: { externalDir: true },
  outputFileTracingRoot: join(here, ".."),
  async rewrites() {
    return [{ source: "/api/census.json", destination: "/api/census" }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default config;

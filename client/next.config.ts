import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export deploys cleanly to any CDN / Vercel static output (`dist/`).
  output: "export",
  distDir: "dist",
  assetPrefix: process.env.NEXT_PUBLIC_ASSET_PREFIX || undefined,
  allowedDevOrigins: ['172.20.10.2'],
  turbopack: {
    resolveAlias: {
      // MSW v3 sets `"node": null` on `msw/browser`; alias to a no-op during SSR passes.
      "msw/browser": {
        browser: "msw/browser",
        default: "./mocks/noop.ts",
      },
    },
  },
  images: {
    unoptimized: true,
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export so the landing page deploys as plain files from `dist/`.
  output: "export",
  distDir: "dist",
  assetPrefix: process.env.NODE_ENV === "production" ? "/landing" : undefined,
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
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;

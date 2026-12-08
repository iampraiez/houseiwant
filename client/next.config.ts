import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export so the landing page deploys as plain files from `dist/`.
  output: "export",
  distDir: "dist",
  assetPrefix:
    process.env.NODE_ENV === "production" ? process.env.FIGMA_PUBLIC_URL || undefined : undefined,
  allowedDevOrigins: ['10.197.90.103'],
  images: {
    unoptimized: true,
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;

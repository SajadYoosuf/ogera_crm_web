import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  // Service worker source (compiled by Next.js from src/app/sw.ts)
  swSrc: "src/app/sw.ts",
  // Output path in the public dir
  swDest: "public/sw.js",
  // Disable SW in development to avoid caching stale dev bundles
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  // Dev only: lets a phone on the same Wi-Fi load the dev JS bundle. Without this, Next blocks it and buttons do nothing.
  allowedDevOrigins: ["192.168.0.105"],
  turbopack: {},
};

export default withSerwist(nextConfig);

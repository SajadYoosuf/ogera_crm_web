import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev only: lets a phone on the same Wi-Fi load the dev JS bundle. Without this, Next blocks it and buttons do nothing.
  allowedDevOrigins: ["192.168.0.105"],
};

export default nextConfig;

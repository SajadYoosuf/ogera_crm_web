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

const isDev = process.env.NODE_ENV !== "production";

/** The backend origin (host only), so the policy lets the app talk to it and load its uploaded images. */
function backendOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").origin;
  } catch {
    return "http://localhost:8000";
  }
}

/**
 * Hosts that serve uploaded media (template header images, lead files). Templates store absolute
 * URLs, so an image can come from a different host than the API this build talks to. Defaults to
 * the production API host, and NEXT_PUBLIC_MEDIA_BASE_URL can override it.
 */
function mediaOrigins(): string {
  const origins = new Set(["https://api.crm.ogera.biz"]);
  // Media files are read from NEXT_PUBLIC_MEDIA_BASE_URL and uploaded to NEXT_PUBLIC_UPLOAD_BASE_URL.
  for (const configured of [process.env.NEXT_PUBLIC_MEDIA_BASE_URL, process.env.NEXT_PUBLIC_UPLOAD_BASE_URL]) {
    if (!configured) continue;
    try {
      origins.add(new URL(configured).origin);
    } catch {
      // Ignore a malformed value; the default host still applies.
    }
  }
  return [...origins].join(" ");
}

/**
 * Content-Security-Policy. Next.js adds small inline scripts to every page, so script-src keeps
 * 'unsafe-inline' until a per-request nonce is set up (a follow-up). The other rules still block
 * framing, plugins, base-tag injection and any request to a host that is not listed here.
 * Hosts: the backend, OpenStreetMap (map tiles and address lookup) and Google/Firebase (push notifications).
 */
const csp = [
  "default-src 'self'",
  // connect.facebook.net is Meta's sign-up script (Settings → WhatsApp → Connect with Meta).
  `script-src 'self' 'unsafe-inline' https://connect.facebook.net${isDev ? " 'unsafe-eval'" : ""}`,
  "frame-src https://www.facebook.com https://web.facebook.com https://staticxx.facebook.com",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${backendOrigin()} ${mediaOrigins()} https://*.tile.openstreetmap.org`,
  // Voice notes and videos in the WhatsApp inbox play from a temporary blob: URL. Without this line the
  // browser blocks them (default-src does not allow blob:), while photos still show through img-src.
  "media-src 'self' blob:",
  "font-src 'self' data:",
  // The tile host is listed here as well as in img-src: the service worker (public/sw.js) fetches every
  // image itself, and a worker's fetch() is checked against connect-src, not img-src. Without it the
  // map shows no tiles in production, while in dev (no service worker) it looks fine.
  `connect-src 'self' ${backendOrigin()} ${mediaOrigins()} https://nominatim.openstreetmap.org https://routing.openstreetmap.de https://*.tile.openstreetmap.org https://*.googleapis.com https://www.gstatic.com https://graph.facebook.com https://www.facebook.com https://web.facebook.com${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  // Dev only: lets a phone on the same Wi-Fi load the dev JS bundle. Without this, Next blocks it and buttons do nothing.
  allowedDevOrigins: ["192.168.0.105"],
  turbopack: {},
  // Cache Components: Next keeps the last few visited pages mounted but hidden (React <Activity>), so going
  // back to one shows it at once with its data, filters and scroll position, instead of loading from scratch.
  cacheComponents: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withSerwist(nextConfig);

/// <reference lib="webworker" />

import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import {
  Serwist,
  NetworkFirst,
  NetworkOnly,
  StaleWhileRevalidate,
  CacheFirst,
  ExpirationPlugin,
} from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Static assets: cache-first, 1-year expiry (content-hashed filenames)
    {
      matcher: /\/_next\/static\/.*/i,
      handler: new CacheFirst({
        cacheName: "next-static",
        plugins: [new ExpirationPlugin({ maxAgeSeconds: 365 * 24 * 60 * 60 })],
      }),
    },
    // Map tiles: straight to the network. They are cross-origin (opaque) responses, which Chrome pads to
    // about 7 MB each in cache storage, so caching them would fill the quota. Must come before the
    // images rule below, which would otherwise take every .png.
    {
      matcher: ({ url }: { url: URL }) => url.hostname.endsWith(".tile.openstreetmap.org"),
      handler: new NetworkOnly(),
    },
    // Images: cache-first, 30-day expiry
    {
      matcher: /\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/i,
      handler: new CacheFirst({
        cacheName: "images",
        plugins: [
          new ExpirationPlugin({ maxAgeSeconds: 30 * 24 * 60 * 60, maxEntries: 60 }),
        ],
      }),
    },
    // GET API calls: network-first with 4s timeout, falls back to cache offline
    {
      matcher: ({ url }: { url: URL }) =>
        url.pathname.startsWith("/leads") ||
        url.pathname.startsWith("/contacts") ||
        url.pathname.startsWith("/employees") ||
        url.pathname.startsWith("/branches"),
      handler: new NetworkFirst({
        cacheName: "api-data",
        networkTimeoutSeconds: 4,
        plugins: [
          new ExpirationPlugin({ maxAgeSeconds: 24 * 60 * 60, maxEntries: 100 }),
        ],
      }),
    },
    // App page navigations: stale-while-revalidate
    {
      matcher: ({ request }: { request: Request }) => request.mode === "navigate",
      handler: new StaleWhileRevalidate({
        cacheName: "pages",
        plugins: [new ExpirationPlugin({ maxAgeSeconds: 24 * 60 * 60 })],
      }),
    },
    ...defaultCache,
  ],
});

serwist.addEventListeners();

// Background Sync: tell the app to flush the offline queue when connectivity returns.
// The app registers the sync tag 'crm-offline-queue' via navigator.serviceWorker.sync.
self.addEventListener("sync", (event) => {
  const syncEvent = event as SyncEvent;
  if (syncEvent.tag === "crm-offline-queue") {
    syncEvent.waitUntil(
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) =>
          client.postMessage({ type: "FLUSH_QUEUE" })
        );
      })
    );
  }
});

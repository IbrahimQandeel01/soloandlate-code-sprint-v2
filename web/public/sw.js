// Minimal service worker: needed so Android offers "Install app". Network only, no caching (AI needs the network).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

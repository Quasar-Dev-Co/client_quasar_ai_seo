/* QuasarAISEO Visibility — service worker: offline support for the installed app.
 * Pages: network first (always fresh when online), cached copy when offline.
 * Build files, fonts, images: cache first (their names change with every build).
 * Registered as /sw.js?v=<build>, so every deploy installs a fresh cache and removes the old one. */
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const PREFIX = "quasar-portal-";
const CACHE = PREFIX + VERSION;
const PAGES = ["/", "/enquiries", "/open", "/results", "/content", "/fixes", "/comments", "/websites"];
const FILES = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icon.png", "/apple-icon.png", "/assets/logo.png", "/assets/icon.png"];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES);
    // Store every page, plus the build files and optimised images each page needs, so the app opens offline.
    const assets = new Set();
    for (const page of PAGES) {
      try {
        const res = await fetch(page, { cache: "reload" });
        if (!res.ok) continue;
        await cache.put(page, res.clone());
        const html = await res.text();
        for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) assets.add(m[0]);
        for (const m of html.matchAll(/\/_next\/image\?url=[^"'\s,\\]+/g)) assets.add(m[0].replace(/&amp;/g, "&"));
      } catch { /* offline during install: the page is cached on the next visit instead */ }
    }
    await Promise.all([...assets].map(url => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

const isStatic = path =>
  path.startsWith("/_next/static/") || path.startsWith("/_next/image") || path.startsWith("/assets/") || path.startsWith("/icons/") ||
  path === "/icon.png" || path === "/apple-icon.png" || path === "/manifest.webmanifest";

async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(key, res.clone());
    return res;
  } catch {
    return (await cache.match(key)) || (await cache.match("/")) ||
      new Response("<!doctype html><meta charset=utf-8><title>Offline</title><p style=\"font-family:system-ui;padding:24px\">U bent offline. / You are offline.</p>", { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") { event.respondWith(networkFirst(request, url.pathname)); return; }
  // In-app navigation data from Next.js stays live; when it fails offline, Next.js loads the cached page instead.
  if (url.searchParams.has("_rsc") || request.headers.get("RSC")) return;
  if (isStatic(url.pathname)) event.respondWith(cacheFirst(request));
});

/* ---------- push notifications (live chat) ----------
 * The backend sends { title, body, tag, url, open }: url is the page of the message, open is the
 * customer's own link to it (a browser tab keeps no login, so a new window signs in with it). */
self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  event.waitUntil(self.registration.showNotification(data.title || "QuasarAISEO", {
    body: data.body || "",
    tag: data.tag,
    renotify: !!data.tag,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { url: data.url || "/", open: data.open },
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const { url = "/", open } = event.notification.data || {};
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const win = windows.find(w => new URL(w.url).origin === self.location.origin);
    if (win) {
      await win.focus();
      win.postMessage({ type: "open", url, open });
      return;
    }
    await self.clients.openWindow(open || url);
  })());
});

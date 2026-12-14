const PREFIX = "rbc-pwa-release-";
const CACHE = PREFIX + RELEASE;
const assets = new Map(FILES.map(({ url, integrity }) => [url, integrity]));
const routes = new Set([
  "/", "/index.html", "/setup", "/home", "/activity", "/budget", "/savings", "/more",
  "/analytics", "/categories", "/settings", "/help", "/privacy", "/about",
  "/proof", "/repository-lab",
]);

function verifiedRequest(url) {
  return new Request(new URL(url, self.location.origin), {
    cache: "reload",
    integrity: assets.get(url),
    redirect: "error",
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await cache.addAll(FILES.map(({ url }) => verifiedRequest(url)));
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});

self.addEventListener("activate", (event) => {
  // The browser activates this release only after old controlled pages are gone.
  event.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)))
  ));
});

async function asset(url) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(url);
  if (stored) return stored;
  const response = await fetch(verifiedRequest(url));
  if (!response.ok) throw new Error("RBC release asset unavailable");
  await cache.put(url, response.clone()).catch(() => {});
  return response;
}

function unavailable() {
  return new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RBC is unavailable</title><body><main><h1>RBC could not open this page</h1><p>Connect to the internet and retry. If an update is pending, close all RBC tabs or app windows and reopen RBC.</p><a href="">Retry</a></main></body></html>',
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

function assetPath(pathname) {
  try {
    return pathname.split("/").map((part) => encodeURIComponent(decodeURIComponent(part))).join("/");
  } catch {
    return pathname;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== "GET") return;
  if (request.mode === "navigate") {
    if (routes.has(url.pathname.replace(/\/$/, "") || "/")) {
      event.respondWith(asset("/index.html").catch(unavailable));
    } else {
      event.respondWith(fetch(request).catch(unavailable));
    }
  } else {
    const key = assetPath(url.pathname);
    if (assets.has(key)) event.respondWith(asset(key).catch(() => Response.error()));
  }
});

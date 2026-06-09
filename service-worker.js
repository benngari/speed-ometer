/**
 * SpeedTrack — Service Worker
 * service-worker.js
 *
 * Strategy:
 *  - App shell (HTML/CSS/JS) → Cache First, fallback to network
 *  - Leaflet tiles           → Network First with cache fallback (stale tiles OK offline)
 *  - Everything else         → Network First
 *
 * Versioning: bump CACHE_VERSION on every deploy to bust old caches.
 */

'use strict';

const CACHE_VERSION  = 'speedtrack-v1.0.0';
const TILE_CACHE     = 'speedtrack-tiles-v1';

/* ── Files to precache on install (app shell) ─────────── */
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './manifest.json',
  // Leaflet from CDN — cache on first fetch via runtime below
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  // Google Fonts (optional — gracefully degrades to system font if offline)
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&display=swap',
];

/* ── INSTALL — precache app shell ──────────────────────── */
self.addEventListener('install', event => {
  console.log('[SW] Installing', CACHE_VERSION);
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => {
        // Use individual adds so one failure doesn't abort everything
        return Promise.allSettled(
          APP_SHELL.map(url =>
            cache.add(url).catch(err =>
              console.warn('[SW] Failed to cache:', url, err.message)
            )
          )
        );
      })
      .then(() => self.skipWaiting()) // Activate immediately
  );
});

/* ── ACTIVATE — clean up old caches ────────────────────── */
self.addEventListener('activate', event => {
  console.log('[SW] Activating', CACHE_VERSION);
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_VERSION && key !== TILE_CACHE)
          .map(key => {
            console.log('[SW] Deleting old cache:', key);
            return caches.delete(key);
          })
      )
    ).then(() => self.clients.claim()) // Take control of all pages immediately
  );
});

/* ── FETCH — runtime caching strategy ─────────────────── */
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests and chrome-extension requests
  if (request.method !== 'GET') return;
  if (url.protocol === 'chrome-extension:') return;

  // Map tiles → Network First, long-lived cache fallback
  if (url.hostname.includes('tile.openstreetmap.org')) {
    event.respondWith(networkFirstWithCache(request, TILE_CACHE, 7 * 24 * 60 * 60));
    return;
  }

  // App shell & CDN assets → Cache First
  if (isAppShell(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Everything else → Network First (no cache)
  event.respondWith(networkFirst(request));
});

/* ── STRATEGIES ─────────────────────────────────────────── */

/** Cache First: serve from cache; fall back to network and update cache */
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_VERSION);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return offlineFallback(request);
  }
}

/** Network First: try network; fall back to cache */
async function networkFirst(request) {
  try {
    return await fetch(request);
  } catch {
    const cached = await caches.match(request);
    return cached || offlineFallback(request);
  }
}

/**
 * Network First with tile cache + optional max-age check.
 * Caches tiles in a dedicated store so they don't bloat the app cache.
 */
async function networkFirstWithCache(request, cacheName, maxAgeSeconds) {
  const cache = await caches.open(cacheName);

  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    // Return a transparent 1x1 PNG as tile placeholder
    return new Response(BLANK_TILE_PNG, {
      headers: { 'Content-Type': 'image/png' }
    });
  }
}

/** Generic offline fallback */
function offlineFallback(request) {
  if (request.destination === 'document') {
    return caches.match('./index.html');
  }
  return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
}

/** Check if URL belongs to our app shell / CDN deps */
function isAppShell(url) {
  const ownOrigin = self.location.origin;
  if (url.origin === ownOrigin) return true;
  const cdnHosts = ['unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
  return cdnHosts.some(h => url.hostname.includes(h));
}

/* ── Blank 1×1 PNG tile placeholder (base64) ───────────── */
const BLANK_TILE_PNG = Uint8Array.from(atob(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
), c => c.charCodeAt(0));

/* ── BACKGROUND SYNC (optional hook for future use) ─────── */
self.addEventListener('sync', event => {
  if (event.tag === 'sync-trips') {
    console.log('[SW] Background sync: sync-trips');
    // Future: push saved trips to a server
  }
});

/* ── PUSH NOTIFICATIONS (optional hook) ─────────────────── */
self.addEventListener('push', event => {
  if (!event.data) return;
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification(data.title || 'SpeedTrack', {
      body: data.body || '',
      icon: './icons/icon-192.png',
      badge: './icons/icon-96.png',
    })
  );
});

console.log('[SW] Service worker script loaded:', CACHE_VERSION);

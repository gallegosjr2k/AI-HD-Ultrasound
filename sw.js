// A robust service worker with explicit pre-caching for PWA installability.
const CACHE_NAME = 'hd-usg-cache-v17'; 

// List all the essential files that make up the app shell.
const urlsToCache = [
  './',
  './index.html',
  './index.js',
  './index.css',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './IIMIcon.png'
];

// Install: Pre-caches the entire app shell.
self.addEventListener('install', event => {
  console.log('[Service Worker] Install Event - Caching App Shell');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[Service Worker] Caching all: app shell and content');
        return cache.addAll(urlsToCache);
      })
      .then(() => {
        // Force the waiting service worker to become the active service worker.
        self.skipWaiting();
      })
  );
});

// Activate: Cleans up old caches. This is crucial for updates.
self.addEventListener('activate', event => {
  console.log('[Service Worker] Activate Event');
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            console.log('[Service Worker] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      // Tell the active service worker to take control of the page immediately.
      return self.clients.claim();
    })
  );
});

// Fetch: Implements a "Cache-first, falling back to network" strategy.
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      // If we have a cached response, return it.
      if (cachedResponse) {
        return cachedResponse;
      }
      // If not in cache, fetch from the network.
      return fetch(event.request);
    })
  );
});
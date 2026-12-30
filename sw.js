/* Тотем Собачки — service worker: офлайн-кеш и установка как приложение.
   При обновлении файлов сайта увеличьте версию CACHE (v5 → v6 …). */
const CACHE = 'totem-sobachka-v8';

const CORE = [
  './',
  'index.html',
  'privacy.html',
  'consent.html',
  'terms.html',
  'styles.css',
  'cards.js',
  'app.js',
  'manifest.webmanifest',
  'favicon.svg',
  'apple-touch-icon.png',
  'sbp-qr.png',
  'icons/logo-corgi.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'fonts/manrope-normal-cyrillic.woff2',
  'fonts/manrope-normal-latin.woff2',
  'fonts/literata-normal-cyrillic.woff2',
  'fonts/literata-normal-latin.woff2',
  'fonts/literata-italic-cyrillic.woff2',
  'fonts/literata-italic-latin.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Страницы: сначала сеть (чтобы обновления прилетали сразу), без сети — кеш.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request, { ignoreSearch: true })
            .then((cached) => cached || caches.match('index.html') || caches.match('./'))
        )
    );
    return;
  }

  // Статика: сначала кеш, при промахе — сеть (и кладём в кеш).
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});

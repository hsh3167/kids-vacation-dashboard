const CACHE_NAME = 'starlight-vacation-v8';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './firebase-applet-config.json',
  './css/styles.css',
  './js/data.js',
  './js/firebase.js',
  './js/quiz.js',
  './js/weather.js',
  './js/sound.js',
  './js/confetti.js',
  './js/app.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/castle-lv1.webp',
  './assets/castle-lv2.webp',
  './assets/castle-lv3.webp',
  './assets/castle-lv4.webp',
  './assets/castle-lv5.webp',
  './assets/char-lv1.webp',
  './assets/char-lv2.webp',
  './assets/char-lv3.webp',
  './assets/char-lv4.webp',
  './assets/char-lv5.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

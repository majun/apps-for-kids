// Offline režim: všechny soubory aplikace se uloží do tabletu.
// Při změně aplikace zvyšte VERSION, aby si tablet stáhl novou verzi.
const VERSION = 'ucime-se-v1';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/app.js',
  './js/store.js',
  './js/speech.js',
  './js/content.js',
  './js/strokes.js',
  './js/ui.js',
  './js/screens/home.js',
  './js/screens/beads.js',
  './js/screens/compare.js',
  './js/screens/missing.js',
  './js/screens/write.js',
  './js/screens/words.js',
  './js/screens/read.js',
  './js/screens/first.js',
  './js/screens/done.js',
  './js/screens/parent.js',
  './js/screens/worksheet.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(e.request).then((res) => {
          if (res.ok && new URL(e.request.url).origin === location.origin) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(e.request, copy));
          }
          return res;
        }),
    ),
  );
});

// Offline režim: s internetem se vždy načte nejnovější verze z webu,
// bez internetu se použije poslední uložená kopie v tabletu.
const BUILD = 'v11';
// Stabilní (/) a testovací (/dev/) verze mají každá své úložiště a navzájem si je nemažou.
const SCOPE = new URL(self.registration.scope).pathname;
const PREFIX = `ucime-se:${SCOPE}:`;
const VERSION = PREFIX + BUILD;
const isLegacy = (k) => /^ucime-se-v\d+$/.test(k); // staré názvy bez rozlišení verze
const TIMEOUT_MS = 4000;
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
  './js/recognizer.js',
  './js/pad.js',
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
  './js/screens/count.js',
  './js/screens/dictNumbers.js',
  './js/screens/subtract.js',
  './js/screens/decompose.js',
  './js/screens/numberline.js',
  './js/screens/syllables.js',
  './js/screens/sounds.js',
  './js/screens/dictLetters.js',
  './js/screens/memory.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && (k.startsWith(PREFIX) || isLegacy(k))).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // soubory testovací verze nechává stabilní verze na pokoji (má je na starosti její vlastní sw.js)
  if (!SCOPE.endsWith('/dev/') && url.pathname.startsWith(SCOPE + 'dev/')) return;
  e.respondWith(networkFirst(e.request));
});

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  try {
    const res = await Promise.race([
      fetch(request, { cache: 'no-cache' }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
    ]);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    if (request.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
    return Response.error();
  }
}

/* Offline support: precache the app shell, cache fonts and PDF.js data on first use */
const VERSION = 'vitass-v3';
const SHELL = [
  './',
  'index.html',
  'app.js',
  'toolkit.js',
  'style.css',
  'manifest.webmanifest',
  'vendor/pdf.min.js',
  'vendor/pdf.worker.min.js',
  'vendor/pdf-lib.min.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'features/align.js',
  'features/autosave.js',
  'features/checklist.js',
  'features/cover.js',
  'features/deadlines.js',
  'features/filename.js',
  'features/history.js',
  'features/imagetools.js',
  'features/merge.js',
  'features/navigator.js',
  'features/pagenum.js',
  'features/pageorder.js',
  'features/photos.js',
  'features/profile.js',
  'features/shortcuts.js',
  'features/signature.js',
  'features/snippets.js',
  'features/stamp.js',
  'features/theme.js',
  'features/watermark.js',
  'features/attendance.js',
  'features/gpa.js',
  'features/pwa.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Stale-while-revalidate: instant from cache, refreshed in the background.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !fonts) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const key = sameOrigin && req.mode === 'navigate' ? './' : req;
    const hit = await cache.match(key, { ignoreSearch: req.mode === 'navigate' });
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(key, res.clone());
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});

self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });

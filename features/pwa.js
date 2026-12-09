/* Installable, offline-capable app + deep links (?tool=…, ?blank=1) and opening PDFs from the OS */
const api = window.__vit;

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) api.toast('An update is ready — it will load next time you open the app.', 4000);
      });
    });
  }).catch(err => console.warn('service worker', err));
}

let deferred = null;
const installTool = api.registerTool({
  id: 'install', section: 'app', icon: '📲', title: 'Install as an app',
  desc: 'Works offline — even when the hostel Wi-Fi doesn’t', keywords: 'pwa offline desktop home screen',
  async run() {
    if (deferred) {
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === 'accepted') api.toast('Installed! Find it on your home screen / app list.');
      deferred = null;
      return;
    }
    const ios = /iPhone|iPad/.test(navigator.userAgent);
    api.dialog({
      title: 'Install as an app',
      body: ios
        ? '<p>In Safari, tap <b>Share</b> → <b>Add to Home Screen</b>.</p>'
        : '<p>Use your browser menu → <b>Install app</b> (or <b>Add to Home screen</b>). Once installed, it opens instantly and works without internet.</p>',
    });
  },
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; installTool.classList.add('highlight'); });
window.addEventListener('appinstalled', () => { installTool.hidden = true; });
if (matchMedia('(display-mode: standalone)').matches) installTool.hidden = true;

window.addEventListener('offline', () => api.toast('You’re offline — everything still works here.', 3500));

// deep links
const q = new URLSearchParams(location.search);
if (q.get('tool')) setTimeout(() => api.runTool(q.get('tool')), 300);
if (q.get('blank')) api.startBlank();

// "Open with…" a PDF from the OS (installed app, Chromium file handling)
if ('launchQueue' in window) {
  window.launchQueue.setConsumer(async params => {
    const h = params.files && params.files[0];
    if (!h) return;
    const f = await h.getFile();
    if (api.isPdfFile(f)) api.openPdf(f);
  });
}

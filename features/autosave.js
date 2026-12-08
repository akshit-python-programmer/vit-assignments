/* Autosave to IndexedDB so a closed tab or a dead battery doesn't cost you your DA */
const api = window.__vit;
const st = api.state;
const DB = 'vitass', STORE = 'session', KEY = 'last';

function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { res(req && req.result); d.close(); };
    tx.onerror = tx.onabort = () => { rej(tx.error); d.close(); };
  });
}
const getSession = () => idb('readonly', s => s.get(KEY));
const putSession = v => idb('readwrite', s => s.put(v, KEY));
const clearSession = () => idb('readwrite', s => s.delete(KEY));

let restoring = false, timer = 0, ready = false;

async function save() {
  if (restoring || !ready) return;
  if (!st.pages.length) { await clearSession().catch(() => {}); return; }
  const used = new Set(st.items.filter(i => i.type === 'image').map(i => i.imgId));
  const images = [];
  for (const rec of st.images.values()) {
    if (rec.generated && !used.has(rec.id)) continue;
    try { images.push({ id: rec.id, name: rec.name, generated: !!rec.generated, blob: await (await fetch(rec.url)).blob() }); } catch {}
  }
  const data = {
    v: 1, savedAt: Date.now(), name: st.name, baseBytes: st.baseBytes,
    pages: st.pages.map(p => ({ id: p.id, src: p.src, w: p.w, h: p.h, rot: p.rot })),
    items: st.items.map(({ el, ...r }) => r),
    images,
  };
  try { await putSession(data); setStatus('saved'); }
  catch (err) { console.warn('autosave failed', err); setStatus('failed'); }
}
function schedule() {
  if (restoring || !ready) return;
  setStatus('pending');
  clearTimeout(timer);
  timer = setTimeout(save, 1200);
}
['items-changed', 'pages-changed', 'history-restored', 'doc-opened'].forEach(e => api.on(e, schedule));

async function restore(data) {
  restoring = true;
  try {
    if (st.pdfjsDoc) { st.pdfjsDoc.destroy().catch(() => {}); st.pdfjsDoc = null; }
    st.items = [];
    let doc = null;
    if (data.baseBytes) doc = await api.pdfjsLib.getDocument({ ...api.PDFJS_OPTS, data: data.baseBytes.slice() }).promise;
    const pageIds = new Map();
    const pages = [];
    for (const p of data.pages) {
      const rec = { id: api.uid('p'), src: p.src, pdfPage: null, vp: null, w: p.w, h: p.h, rot: p.rot || 0 };
      if (p.src != null && doc) { rec.pdfPage = await doc.getPage(p.src + 1); rec.vp = rec.pdfPage.getViewport({ scale: 1 }); }
      pageIds.set(p.id, rec.id);
      pages.push(rec);
    }
    const imgIds = new Map();
    for (const im of data.images) {
      const [rec] = await api.addImageFiles([new File([im.blob], im.name, { type: im.blob.type || 'image/png' })]);
      if (!rec) continue;
      imgIds.set(im.id, rec.id);
      if (im.generated) { rec.generated = true; rec.thumb.hidden = true; }
    }
    st.baseBytes = data.baseBytes || null;
    st.pdfjsDoc = doc;
    st.name = data.name || 'assignment';
    st.pages = pages;
    st.items = data.items
      .filter(it => pageIds.has(it.pageId) && (it.type !== 'image' || imgIds.has(it.imgId)))
      .map(it => ({ ...it, id: api.uid('it'), pageId: pageIds.get(it.pageId), ...(it.type === 'image' ? { imgId: imgIds.get(it.imgId) } : {}) }));
    api.rebuildDOM();
  } finally {
    restoring = false;
  }
  api.emit('doc-opened', { name: st.name, restored: true });
  api.emit('pages-changed', { reason: 'restore' });
  api.toast(`Restored “${st.name}” — ${st.pages.length} page${st.pages.length === 1 ? '' : 's'}`);
}

/* status pill */
const pill = api.h('span', 'save-pill');
pill.hidden = true;
api.$('.export').prepend(pill);
function setStatus(s) {
  pill.hidden = !st.pages.length;
  pill.dataset.s = s;
  pill.textContent = { pending: 'Saving…', saved: 'Saved on this device', failed: 'Not saved' }[s] || '';
  pill.title = s === 'failed' ? 'Autosave failed (storage full or private mode)' : 'Your work is kept in this browser until you clear it';
}

/* restore banner on the start screen */
const banner = api.h('div', 'restore');
banner.hidden = true;
api.els.dropzone.prepend(banner);

async function init() {
  let data = null;
  try { data = await getSession(); } catch (err) { console.warn('autosave unavailable', err); }
  ready = true;
  if (!data || !data.pages || !data.pages.length || st.pages.length) return;
  const when = new Date(data.savedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  banner.innerHTML = '<div><b>Pick up where you left off?</b><small></small></div><button class="btn primary" type="button" data-a="restore">Restore</button><button class="btn" type="button" data-a="discard">Discard</button>';
  banner.querySelector('small').textContent = `“${data.name}” · ${data.pages.length} page${data.pages.length === 1 ? '' : 's'} · ${data.items.length} item${data.items.length === 1 ? '' : 's'} · saved ${when}`;
  banner.hidden = false;
  banner.addEventListener('click', async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    banner.hidden = true;
    if (a === 'restore') { try { await restore(data); } catch (err) { console.error(err); api.toast('Couldn’t restore that session, sorry.'); } }
    else { await clearSession().catch(() => {}); api.toast('Discarded'); }
  });
}
init();
api.on('doc-opened', d => { if (!d.restored) banner.hidden = true; });
api.autosave = { save, getSession, clearSession, restore };

api.registerTool({
  id: 'autosave-clear', section: 'app', icon: '🧹', title: 'Clear saved work',
  desc: 'Remove the autosaved copy from this browser', keywords: 'autosave storage privacy shared computer lab',
  async run() {
    if (!confirm('Remove the autosaved copy of your work from this browser? (Useful on a shared lab computer.)')) return;
    clearTimeout(timer);
    await clearSession().catch(() => {});
    pill.hidden = true;
    api.toast('Saved copy removed from this browser');
  },
});

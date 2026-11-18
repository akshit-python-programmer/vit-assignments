/* ============================================================
   VIT Toolkit: a side drawer that feature modules plug into,
   plus small shared UI helpers (dialogs, storage, forms).
   ============================================================ */
const api = window.__vit;
const { h, $ } = api;

/* ---------- storage ---------- */
api.store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(`vitass:${key}`); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`vitass:${key}`, JSON.stringify(value)); } catch {}
  },
  del(key) { try { localStorage.removeItem(`vitass:${key}`); } catch {} },
};

/* ---------- drawer ---------- */
const drawer = h('aside', 'drawer');
drawer.id = 'toolkit';
drawer.hidden = true;
drawer.setAttribute('aria-label', 'VIT Toolkit');
drawer.innerHTML = `
  <div class="drawer-head">
    <div>
      <strong>VIT Toolkit</strong>
      <small>Everything you need for a DA, lab record or project report</small>
    </div>
    <button class="btn icon" id="drawerClose" aria-label="Close toolkit" title="Close (Esc)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
  <input class="drawer-search" id="drawerSearch" type="search" placeholder="Search tools…" aria-label="Search tools">
  <div class="drawer-body" id="drawerBody"></div>`;
document.body.append(drawer);

const SECTIONS = [
  ['you', 'You'],
  ['assignment', 'Assignment'],
  ['pages', 'Pages'],
  ['insert', 'Insert'],
  ['campus', 'Campus life'],
  ['app', 'App'],
];
const sectionEls = new Map();
for (const [id, label] of SECTIONS) {
  const sec = h('section', 'tool-sec');
  sec.dataset.sec = id;
  const t = h('h3'); t.textContent = label;
  const list = h('div', 'tool-list');
  sec.append(t, list);
  sec.hidden = true;
  $('#drawerBody', drawer).append(sec);
  sectionEls.set(id, { sec, list });
}

const tools = [];
/**
 * Register a toolkit entry.
 * { id, section, title, desc, icon (emoji/text), run(), needsDoc, keywords }
 */
api.registerTool = tool => {
  tools.push(tool);
  const s = sectionEls.get(tool.section) || sectionEls.get('app');
  const b = h('button', 'tool');
  b.type = 'button';
  b.dataset.tool = tool.id;
  b.innerHTML = '<span class="tool-ic" aria-hidden="true"></span><span class="tool-tx"><b></b><small></small></span>';
  b.querySelector('.tool-ic').textContent = tool.icon || '•';
  b.querySelector('b').textContent = tool.title;
  b.querySelector('small').textContent = tool.desc || '';
  b.addEventListener('click', () => api.runTool(tool.id));
  tool.btn = b;
  s.list.append(b);
  s.sec.hidden = false;
  return b;
};

api.runTool = id => {
  const tool = tools.find(t => t.id === id);
  if (!tool) return;
  if (tool.needsDoc && !api.state.pages.length) {
    api.toast('Open a PDF first (or start with a blank page).');
    return;
  }
  if (window.innerWidth <= 900) closeDrawer();
  tool.run();
};

$('#drawerSearch', drawer).addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase();
  for (const t of tools) {
    const hay = `${t.title} ${t.desc || ''} ${t.keywords || ''}`.toLowerCase();
    t.btn.hidden = q && !hay.includes(q);
  }
  for (const { sec, list } of sectionEls.values()) {
    sec.hidden = ![...list.children].some(c => !c.hidden);
  }
});

function openDrawer() {
  drawer.style.top = `${Math.round($('.topbar').getBoundingClientRect().bottom)}px`;
  drawer.hidden = false;
  document.body.classList.add('drawer-open');
  toggleBtn.setAttribute('aria-expanded', 'true');
  setTimeout(() => api.state.fit && api.state.pages.length && api.els.zoomFit.click(), 0);
}
function closeDrawer() {
  drawer.hidden = true;
  document.body.classList.remove('drawer-open');
  toggleBtn.setAttribute('aria-expanded', 'false');
  setTimeout(() => api.state.fit && api.state.pages.length && api.els.zoomFit.click(), 0);
}
api.openDrawer = openDrawer;
api.closeDrawer = closeDrawer;
$('#drawerClose', drawer).addEventListener('click', closeDrawer);

const toggleBtn = h('button', 'btn toolkit-btn');
toggleBtn.id = 'btnToolkit';
toggleBtn.type = 'button';
toggleBtn.title = 'VIT Toolkit — cover page, name stamp, page numbers and more (K)';
toggleBtn.setAttribute('aria-controls', 'toolkit');
toggleBtn.setAttribute('aria-expanded', 'false');
toggleBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg><span>Toolkit</span><i class="badge" hidden></i>';
toggleBtn.addEventListener('click', () => (drawer.hidden ? openDrawer() : closeDrawer()));
$('.brand').after(toggleBtn);
api.toolkitButton = toggleBtn;

/** Little red count on the Toolkit button (used by reminders). */
api.setBadge = n => {
  const b = toggleBtn.querySelector('.badge');
  b.hidden = !n;
  b.textContent = n > 9 ? '9+' : String(n || '');
};

document.addEventListener('keydown', e => {
  if (api.isField(document.activeElement) || api.state.editing) return;
  if (e.key === 'Escape' && !drawer.hidden && !document.querySelector('.modal.dlg:not([hidden])')) { closeDrawer(); return; }
  if ((e.key === 'k' || e.key === 'K') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    drawer.hidden ? openDrawer() : closeDrawer();
    if (!drawer.hidden) $('#drawerSearch', drawer).focus();
  }
});

/* ---------- dialogs ---------- */
/**
 * api.dialog({ title, body: Node|string, wide, actions: [{ label, primary, danger, onClick }] })
 * onClick may return false to keep the dialog open. Returns { close, el }.
 */
api.dialog = ({ title, body, wide = false, actions = [{ label: 'Close' }], onClose } = {}) => {
  const wrap = h('div', 'modal dlg');
  const card = h('div', `card${wide ? ' wide' : ''}`);
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  const hd = h('h2'); hd.textContent = title || '';
  const id = api.uid('dlg');
  hd.id = id;
  card.setAttribute('aria-labelledby', id);
  const bd = h('div', 'dlg-body');
  if (typeof body === 'string') bd.innerHTML = body; else if (body) bd.append(body);
  const act = h('div', 'actions');
  const prevFocus = document.activeElement;
  const close = () => {
    wrap.remove();
    document.removeEventListener('keydown', onKey, true);
    onClose && onClose();
    prevFocus && prevFocus.focus && prevFocus.focus({ preventScroll: true });
  };
  for (const a of actions) {
    const b = h('button', `btn${a.primary ? ' primary' : ''}${a.danger ? ' danger' : ''}`);
    b.type = 'button';
    b.textContent = a.label;
    b.addEventListener('click', async () => {
      const r = a.onClick ? await a.onClick(bd) : undefined;
      if (r !== false) close();
    });
    act.append(b);
  }
  card.append(hd, bd, act);
  wrap.append(card);
  wrap.addEventListener('pointerdown', e => { if (e.target === wrap) close(); });
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  document.body.append(wrap);
  const first = bd.querySelector('input, select, textarea, button') || act.querySelector('.primary') || act.lastChild;
  first && first.focus({ preventScroll: true });
  return { close, el: bd, card };
};

/** Build a simple form from field specs. Returns { el, values(), set(obj) }. */
api.form = (fields, values = {}) => {
  const el = h('div', 'form-grid');
  const inputs = new Map();
  for (const f of fields) {
    const lab = h('label', `fld${f.full ? ' full' : ''}`);
    const sp = h('span'); sp.textContent = f.label;
    lab.append(sp);
    let inp;
    if (f.type === 'select') {
      inp = h('select');
      for (const o of f.options) {
        const op = h('option');
        const [v, l] = Array.isArray(o) ? o : [o, o];
        op.value = v; op.textContent = l;
        inp.append(op);
      }
    } else if (f.type === 'textarea') {
      inp = h('textarea'); inp.rows = f.rows || 3;
    } else if (f.type === 'checkbox') {
      lab.classList.add('check');
      inp = h('input'); inp.type = 'checkbox';
      lab.prepend(inp);
    } else {
      inp = h('input'); inp.type = f.type || 'text';
      if (f.min != null) inp.min = f.min;
      if (f.max != null) inp.max = f.max;
      if (f.step != null) inp.step = f.step;
    }
    inp.name = f.name;
    if (f.placeholder) inp.placeholder = f.placeholder;
    if (f.pattern) inp.pattern = f.pattern;
    if (f.upper) inp.addEventListener('input', () => { const p = inp.selectionStart; inp.value = inp.value.toUpperCase(); inp.setSelectionRange(p, p); });
    if (f.type !== 'checkbox') lab.append(inp);
    if (f.hint) { const hi = h('small'); hi.textContent = f.hint; lab.append(hi); }
    inputs.set(f.name, inp);
    el.append(lab);
  }
  const set = obj => {
    for (const [k, inp] of inputs) {
      if (!(k in obj)) continue;
      if (inp.type === 'checkbox') inp.checked = !!obj[k]; else inp.value = obj[k] ?? '';
    }
  };
  const defaults = {};
  for (const f of fields) if ('value' in f) defaults[f.name] = f.value;
  set({ ...defaults, ...values });
  const vals = () => {
    const o = {};
    for (const [k, inp] of inputs) o[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? parseFloat(inp.value) : inp.value.trim();
    return o;
  };
  return { el, values: vals, set, inputs };
};

/** Page the user is looking at (or the first one). */
api.currentPage = () => (api.focusPoint() || {}).pg || api.state.pages[0] || null;

/** Place a ready-made line of text: align 'left' | 'center' | 'right' within the page. */
api.placeText = (pg, text, { x = 0, y = 0, align = 'left', margin = 0, tag, ...style } = {}) => {
  const it = api.addText(pg, x, y, { text, ...style });
  if (tag) it.tag = tag;
  api.measureText(it);
  if (align === 'center') it.x = (pg.w - it.w) / 2;
  else if (align === 'right') it.x = pg.w - it.w - margin;
  api.clampItem(it, pg);
  api.placeItemEl(it);
  return it;
};

/** Remove every item carrying a tag (e.g. old page numbers before re-numbering). */
api.removeTagged = tag => {
  const its = api.state.items.filter(i => i.tag === tag);
  its.forEach(i => api.removeItem(i));
  api.cleanupGenerated();
  return its.length;
};

/** Turn a canvas into a tray image record (keeps transparency). */
api.canvasToImage = async (canvas, name = 'image.png', { hidden = true } = {}) => {
  const blob = await api.toBlob(canvas, 'image/png');
  const [rec] = await api.addImageFiles([new File([blob], name, { type: 'image/png' })]);
  if (rec && hidden) { rec.generated = true; rec.thumb.hidden = true; }
  return rec;
};

/** Drop generated images (borders, watermarks…) that are no longer placed anywhere. */
api.cleanupGenerated = () => {
  for (const rec of [...api.state.images.values()]) {
    if (!rec.generated || api.state.items.some(i => i.imgId === rec.id)) continue;
    api.state.images.delete(rec.id);
    rec.thumb.remove();
    URL.revokeObjectURL(rec.url);
  }
};

api.registerTool({
  id: 'about', section: 'app', icon: 'ℹ️', title: 'About this app',
  desc: 'Private, in-browser, made for VIT students', keywords: 'help privacy',
  run() {
    api.dialog({
      title: 'About Assignment PDF Editor',
      body: `<p>Built for VIT students who submit Digital Assignments, lab records and reports on VTOP.</p>
        <p>Everything happens in your browser: your PDFs, images and details never leave your device.</p>
        <p>Made by <a href="https://akshitkumarlall.com" target="_blank" rel="noopener">Akshitkumarlall.com</a>.</p>`,
    });
  },
});

window.dispatchEvent(new Event('vit-toolkit-ready'));

/* Align to the page and change stacking order for the selected item */
const api = window.__vit;
const st = api.state;
const M = 36; // half-inch margin

const ACTIONS = {
  left: (it, pg) => { it.x = M; },
  hcenter: (it, pg) => { it.x = (pg.w - it.w) / 2; },
  right: (it, pg) => { it.x = pg.w - it.w - M; },
  top: (it, pg) => { it.y = M; },
  vcenter: (it, pg) => { it.y = (pg.h - it.h) / 2; },
  bottom: (it, pg) => { it.y = pg.h - it.h - M; },
};

export function align(how) {
  const it = st.selected;
  if (!it) return;
  const pg = api.pageById(it.pageId);
  if (it.type === 'text') api.measureText(it);
  ACTIONS[how](it, pg);
  api.clampItem(it, pg);
  api.placeItemEl(it);
  api.emit('items-changed', { reason: 'align' });
}

export function arrange(how) {
  const it = st.selected;
  if (!it) return;
  const i = st.items.indexOf(it);
  st.items.splice(i, 1);
  const layer = it.el.parentNode;
  if (how === 'front') { st.items.push(it); layer.append(it.el); }
  else {
    // stay above locked layers (cover border, watermark) so it remains clickable
    const firstFree = st.items.findIndex(o => o.pageId === it.pageId && !o.locked);
    st.items.splice(firstFree < 0 ? st.items.length : firstFree, 0, it);
    const before = [...layer.children].find(c => !c.classList.contains('locked') && c !== it.el);
    before ? layer.insertBefore(it.el, before) : layer.append(it.el);
  }
  api.emit('items-changed', { reason: 'arrange' });
}
api.alignSelected = align;
api.arrangeSelected = arrange;

const sel = api.h('select');
sel.title = 'Align on the page / bring to front';
sel.setAttribute('aria-label', 'Align and arrange');
sel.innerHTML = `<option value="">Align…</option>
  <optgroup label="Align to page">
    <option value="left">⇤ Left margin</option><option value="hcenter">↔ Centre horizontally</option><option value="right">⇥ Right margin</option>
    <option value="top">⤒ Top margin</option><option value="vcenter">↕ Centre vertically</option><option value="bottom">⤓ Bottom margin</option>
  </optgroup>
  <optgroup label="Arrange"><option value="front">Bring to front</option><option value="back">Send to back</option></optgroup>`;
sel.addEventListener('change', () => {
  const v = sel.value; sel.value = '';
  if (!v) return;
  if (v === 'front' || v === 'back') arrange(v); else align(v);
});
const dup = api.$('#sDup');
dup.before(sel);
const sep = api.h('span', 'sep'); dup.before(sep);

document.addEventListener('keydown', e => {
  if (!st.selected || api.isField(document.activeElement) || st.editing || !e.altKey || e.ctrlKey || e.metaKey) return;
  const map = { h: 'hcenter', v: 'vcenter', l: 'left', r: 'right', t: 'top', b: 'bottom' };
  const k = map[e.key.toLowerCase()] || map[(e.code || '').replace('Key', '').toLowerCase()];
  if (k) { e.preventDefault(); align(k); }
});

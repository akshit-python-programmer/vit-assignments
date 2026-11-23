/* Undo / redo for everything on the pages: items, text, moves, page inserts and deletes */
const api = window.__vit;
const st = api.state;
const MAX = 120;

let undo = [], redo = [], current = null, restoring = false, scheduled = false, lastCoalesce = 0;

function snap() {
  return {
    pages: st.pages.slice(),
    items: st.items.map(({ el, ...rest }) => ({ ...rest })),
    key: JSON.stringify([st.pages.map(p => p.id), st.items.map(({ el, ...r }) => r)]),
  };
}

function commit(coalesce) {
  scheduled = false;
  if (restoring) return;
  const s = snap();
  if (current && s.key === current.key) return;
  const now = Date.now();
  if (!(coalesce && now - lastCoalesce < 800 && undo.length)) {
    if (current) undo.push(current);
    if (undo.length > MAX) undo.shift();
  }
  lastCoalesce = coalesce ? now : 0;
  current = s;
  redo = [];
  sync();
}

function onChange(d) {
  if (restoring || st.editing) return;
  if (d && d.coalesce) { commit(true); return; }
  if (!scheduled) { scheduled = true; setTimeout(() => commit(false), 0); }
}
api.on('items-changed', onChange);
api.on('pages-changed', onChange);
api.on('doc-opened', () => { undo = []; redo = []; current = null; setTimeout(() => { current = snap(); sync(); }, 0); });

function restore(s) {
  restoring = true;
  try {
    if (st.editing) st.editing.el.querySelector('.txt').blur();
    st.pages = s.pages.slice();
    st.items = s.items.filter(it => it.type !== 'image' || st.images.has(it.imgId)).map(it => ({ ...it }));
    api.rebuildDOM();
    if (!st.pages.length) { api.els.empty.hidden = false; api.els.btnDownload.disabled = true; }
  } finally {
    restoring = false;
  }
  current = snap();
  api.emit('history-restored');
  sync();
}

api.undo = () => {
  if (scheduled) commit(false);
  if (!undo.length) { api.toast('Nothing to undo'); return; }
  redo.push(current);
  restore(undo.pop());
};
api.redo = () => {
  if (!redo.length) { api.toast('Nothing to redo'); return; }
  undo.push(current);
  restore(redo.pop());
};

/* buttons */
const grp = api.h('div', 'zoom history');
grp.setAttribute('role', 'group');
grp.setAttribute('aria-label', 'History');
grp.innerHTML = `
  <button class="btn icon" id="btnUndo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>
  <button class="btn icon" id="btnRedo" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg></button>`;
api.$('.tools').append(grp);
const bU = grp.querySelector('#btnUndo'), bR = grp.querySelector('#btnRedo');
bU.addEventListener('click', api.undo);
bR.addEventListener('click', api.redo);
function sync() { bU.disabled = !undo.length; bR.disabled = !redo.length; }

document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || api.isField(document.activeElement) || st.editing) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); api.undo(); }
  else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); api.redo(); }
});

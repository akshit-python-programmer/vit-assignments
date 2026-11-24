/* Move pages up/down and duplicate them, right from each page's bar */
const api = window.__vit;
const st = api.state;

const BTN = (act, label, title) => `<button class="pb-btn" data-pact="${act}" title="${title}" aria-label="${title}">${label}</button>`;

function enhance(bar) {
  if (bar.dataset.ordered) return;
  bar.dataset.ordered = '1';
  const spacer = bar.querySelector('.spacer');
  spacer.insertAdjacentHTML('afterend',
    BTN('up', '↑', 'Move page up') + BTN('down', '↓', 'Move page down') + BTN('dup', 'Duplicate', 'Duplicate this page with everything on it'));
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-pact]');
    if (!b) return;
    e.stopPropagation();
    const pg = st.pages.find(p => p.bar === bar);
    if (!pg) return;
    if (b.dataset.pact === 'dup') duplicatePage(pg); else movePage(pg, b.dataset.pact === 'up' ? -1 : 1);
  });
}

function syncButtons() {
  st.pages.forEach((pg, i) => {
    if (!pg.bar) return;
    enhance(pg.bar);
    pg.bar.querySelector('[data-pact="up"]').disabled = i === 0;
    pg.bar.querySelector('[data-pact="down"]').disabled = i === st.pages.length - 1;
  });
}
new MutationObserver(() => syncButtons()).observe(api.els.pages, { childList: true });
api.on('pages-changed', () => setTimeout(syncButtons, 0));
api.on('history-restored', syncButtons);

function scrollToPage(pg) { pg.block && pg.block.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }

export function movePage(pg, dir) {
  const i = st.pages.indexOf(pg), j = i + dir;
  if (i < 0 || j < 0 || j >= st.pages.length) return;
  st.pages.splice(i, 1);
  st.pages.splice(j, 0, pg);
  api.rebuildDOM();
  syncButtons();
  scrollToPage(pg);
  api.emit('pages-changed', { reason: 'move' });
}
api.movePage = movePage;

export function duplicatePage(pg) {
  const copy = { ...pg, id: api.uid('p'), block: null, el: null, canvas: null, layer: null, bar: null, renderedScale: null, rendering: false };
  st.pages.splice(st.pages.indexOf(pg) + 1, 0, copy);
  for (const it of st.items.filter(i => i.pageId === pg.id)) {
    const { el, ...rest } = it;
    st.items.push({ ...rest, id: api.uid('it'), pageId: copy.id, tag: rest.tag === 'cover' ? 'cover-copy' : rest.tag });
  }
  api.rebuildDOM();
  syncButtons();
  scrollToPage(copy);
  api.emit('pages-changed', { reason: 'duplicate' });
  api.emit('items-changed', { reason: 'duplicate-page' });
  api.toast('Page duplicated');
}
api.duplicatePage = duplicatePage;

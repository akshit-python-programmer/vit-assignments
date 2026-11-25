/* "Page 3 / 12" indicator with jump-to-page and keyboard page navigation */
const api = window.__vit;
const st = api.state;

const nav = api.h('div', 'pagenav');
nav.hidden = true;
nav.innerHTML = `
  <button class="pn-btn" data-go="-1" title="Previous page (PageUp)" aria-label="Previous page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
  <label><span class="sr">Go to page</span><input type="number" min="1" value="1" inputmode="numeric" aria-label="Current page"></label>
  <span class="pn-total">/ 1</span>
  <button class="pn-btn" data-go="1" title="Next page (PageDown)" aria-label="Next page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>`;
document.body.append(nav);
const input = nav.querySelector('input'), total = nav.querySelector('.pn-total');

let cur = 0;
function currentIndex() {
  const f = api.focusPoint();
  return f ? st.pages.indexOf(f.pg) : 0;
}
function refresh() {
  nav.hidden = !st.pages.length;
  if (!st.pages.length) return;
  cur = Math.max(0, currentIndex());
  input.max = st.pages.length;
  if (document.activeElement !== input) input.value = cur + 1;
  total.textContent = `/ ${st.pages.length}`;
}

export function goTo(i) {
  i = api.clamp(i, 0, st.pages.length - 1);
  const pg = st.pages[i];
  if (!pg || !pg.block) return;
  const v = api.els.viewer;
  v.scrollTo({ top: pg.block.offsetTop - 8, behavior: 'smooth' });
  cur = i;
  input.value = i + 1;
}
api.goToPage = goTo;

let raf = 0;
api.els.viewer.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(refresh); }, { passive: true });
['pages-changed', 'history-restored', 'doc-opened'].forEach(e => api.on(e, () => setTimeout(refresh, 0)));
window.addEventListener('resize', refresh);

nav.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) goTo(cur + Number(b.dataset.go));
});
input.addEventListener('change', () => { const n = parseInt(input.value, 10); if (n) goTo(n - 1); });
input.addEventListener('keydown', e => { if (e.key === 'Enter') { input.blur(); } });

document.addEventListener('keydown', e => {
  if (!st.pages.length || api.isField(document.activeElement) || st.editing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (st.selected && e.key.startsWith('Arrow')) return;
  const map = { PageDown: 1, PageUp: -1 };
  if (e.key in map) { e.preventDefault(); goTo(currentIndex() + map[e.key]); }
  else if (e.key === 'Home' && !st.selected) { e.preventDefault(); goTo(0); }
  else if (e.key === 'End' && !st.selected) { e.preventDefault(); goTo(st.pages.length - 1); }
  else if ((e.key === 'g' || e.key === 'G') && !st.selected) { e.preventDefault(); input.focus(); input.select(); }
});
refresh();

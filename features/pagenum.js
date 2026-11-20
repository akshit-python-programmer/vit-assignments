/* Page numbers that stay correct when pages are added, deleted or moved */
const api = window.__vit;

const FORMATS = [
  ['Page {n} of {total}', 'Page 3 of 10'],
  ['{n}', '3'],
  ['{n} / {total}', '3 / 10'],
  ['- {n} -', '- 3 -'],
  ['Page {n}', 'Page 3'],
];
const POSITIONS = [['bc', 'Bottom centre'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tc', 'Top centre']];

let live = null; // settings while numbering is on

function apply(cfg) {
  const st = api.state;
  const isCover = pg => st.items.some(i => i.tag === 'cover' && i.pageId === pg.id);
  const counted = st.pages.filter(pg => !(cfg.skipCover && isCover(pg)));
  const total = counted.length + (cfg.start - 1);
  return api.stampAll('pagenum', pg => {
    const i = counted.indexOf(pg);
    if (i < 0) return '';
    return cfg.format.replace(/\{n\}/g, String(i + cfg.start)).replace(/\{total\}/g, String(total));
  }, { pos: cfg.pos, size: cfg.size, color: cfg.color, skipCover: cfg.skipCover, margin: 20 });
}

let pending = false;
api.on('pages-changed', () => {
  if (!live || pending) return;
  pending = true;
  setTimeout(() => {               // let the page change finish first
    pending = false;
    if (live && api.state.items.some(i => i.tag === 'pagenum')) apply(live);
  }, 0);
});

function openNumbers() {
  const saved = api.store.get('pagenum', {});
  const f = api.form([
    { name: 'format', label: 'Format', type: 'select', options: FORMATS, value: FORMATS[0][0] },
    { name: 'pos', label: 'Position', type: 'select', options: POSITIONS, value: 'bc' },
    { name: 'start', label: 'Start at', type: 'number', min: 0, max: 999, step: 1, value: 1 },
    { name: 'size', label: 'Size (pt)', type: 'number', min: 6, max: 24, step: 0.5, value: 10 },
    { name: 'color', label: 'Colour', type: 'color', value: '#344054' },
    { name: 'skipCover', label: "Don't number the cover page", type: 'checkbox', value: true },
  ], saved);
  const has = api.state.items.some(i => i.tag === 'pagenum');
  api.dialog({
    title: 'Page numbers',
    body: f.el,
    actions: [
      ...(has ? [{ label: 'Remove numbers', danger: true, onClick: () => { live = null; api.removeTagged('pagenum'); api.toast('Page numbers removed'); } }] : []),
      { label: 'Cancel' },
      {
        label: has ? 'Update numbers' : 'Add page numbers', primary: true,
        onClick: () => {
          const v = f.values();
          v.start = Number.isFinite(v.start) ? Math.round(v.start) : 1;
          v.size = v.size || 10;
          api.store.set('pagenum', v);
          live = v;
          const n = apply(v);
          api.toast(`Numbered ${n} page${n === 1 ? '' : 's'} — they update as you add or remove pages`);
        },
      },
    ],
  });
}

api.registerTool({
  id: 'pagenum', section: 'assignment', icon: '🔢', title: 'Page numbers',
  desc: '“Page 3 of 10”, auto-updating', keywords: 'number footer',
  needsDoc: true, run: openNumbers,
});

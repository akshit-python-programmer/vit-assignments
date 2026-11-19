/* Put your name and register number on every page (VTOP evaluators love this) */
const api = window.__vit;

const POSITIONS = [
  ['tr', 'Top right'], ['tl', 'Top left'], ['tc', 'Top centre'],
  ['br', 'Bottom right'], ['bl', 'Bottom left'], ['bc', 'Bottom centre'],
];

/** Shared: place one line of text at a page corner on every page; replaces earlier ones with the same tag. */
api.stampAll = (tag, textFor, { pos = 'tr', size = 9, color = '#475467', font = 'helv', bold = false, margin = 22, skipCover = true } = {}) => {
  api.removeTagged(tag);
  let n = 0;
  api.state.pages.forEach((pg, idx) => {
    if (skipCover && api.state.items.some(i => i.tag === 'cover' && i.pageId === pg.id)) return;
    const text = textFor(pg, idx);
    if (!text) return;
    const y = pos[0] === 't' ? margin - 4 : pg.h - margin - size * 1.2 + 4;
    const align = { l: 'left', r: 'right', c: 'center' }[pos[1]];
    api.placeText(pg, text, { x: margin, y, align, margin, tag, size, color, font, bold });
    n++;
  });
  api.select(null);
  return n;
};

function stampText(tpl, p, a) {
  return tpl
    .replace(/\{name\}/gi, p.name || '')
    .replace(/\{reg\}/gi, p.reg || '')
    .replace(/\{course\}/gi, (a && a.course) || '')
    .replace(/\{slot\}/gi, (a && a.slot) || '')
    .replace(/\s*[|·•-]\s*$/, '').replace(/^\s*[|·•-]\s*/, '')
    .trim();
}

function openStamp() {
  const prof = api.profile();
  const saved = api.store.get('stamp', {});
  const f = api.form([
    { name: 'tpl', label: 'Text', full: true, value: '{name} | {reg}', hint: 'Use {name}, {reg}, {course}, {slot}' },
    { name: 'pos', label: 'Position', type: 'select', options: POSITIONS, value: 'tr' },
    { name: 'size', label: 'Size (pt)', type: 'number', min: 6, max: 20, step: 0.5, value: 9 },
    { name: 'color', label: 'Colour', type: 'color', value: '#475467' },
    { name: 'bold', label: 'Bold', type: 'checkbox', value: false },
    { name: 'skipCover', label: 'Skip the cover page', type: 'checkbox', value: true },
  ], saved);
  const wrap = api.h('div');
  const p = api.h('p');
  const preview = api.h('code', 'preview');
  const upd = () => { preview.textContent = stampText(f.values().tpl, prof, api.assignment && api.assignment()) || '(empty)'; };
  f.el.addEventListener('input', upd);
  p.textContent = prof.reg ? 'Preview: ' : 'Your profile has no register number yet — set it in Student profile. Preview: ';
  p.append(preview);
  wrap.append(p, f.el);
  upd();
  const hasStamp = api.state.items.some(i => i.tag === 'stamp');
  api.dialog({
    title: 'Name & register number on every page',
    body: wrap,
    actions: [
      ...(hasStamp ? [{ label: 'Remove stamps', danger: true, onClick: () => { const n = api.removeTagged('stamp'); api.toast(`Removed from ${n} page${n === 1 ? '' : 's'}`); } }] : []),
      { label: 'Cancel' },
      {
        label: hasStamp ? 'Update stamps' : 'Stamp all pages', primary: true,
        onClick: () => {
          const v = f.values();
          const text = stampText(v.tpl, api.profile(), api.assignment && api.assignment());
          if (!text) { api.toast('Nothing to stamp — fill in your profile or change the text.'); return false; }
          api.store.set('stamp', v);
          const n = api.stampAll('stamp', () => text, { ...v, size: v.size || 9 });
          api.toast(`Stamped ${n} page${n === 1 ? '' : 's'}`);
        },
      },
    ],
  });
}

api.registerTool({
  id: 'stamp', section: 'assignment', icon: '🏷️', title: 'Name & reg. no. on every page',
  desc: 'Header/footer stamp in one click', keywords: 'header footer register number watermark',
  needsDoc: true, run: openStamp,
});

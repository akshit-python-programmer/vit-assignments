/* Keyboard shortcuts (and a "?" cheat sheet) */
const api = window.__vit;
const st = api.state;
const mac = /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = mac ? '⌘' : 'Ctrl';

const SHEET = [
  ['File', [[`${MOD} O`, 'Open a PDF'], [`${MOD} S`, 'Download (compressed under the limit)'], [`${MOD} V`, 'Paste a screenshot onto the page']]],
  ['Editing', [['T', 'Add text (click to place)'], ['Double-click', 'Type text anywhere on a page'], ['Enter', 'Edit the selected text'], ['Esc', 'Finish editing / deselect'],
    [`${MOD} B / I / U`, 'Bold, italic, underline'], [`${MOD} D`, 'Duplicate selection'], ['Delete', 'Delete selection'], ['Arrows', 'Nudge (Shift = 10×)'],
    ['R / Shift R', 'Rotate selected image'], ['Alt H / V', 'Centre horizontally / vertically'], [`${MOD} Z`, 'Undo'], [`${MOD} Shift Z`, 'Redo']]],
  ['View', [['+ / −', 'Zoom in / out'], ['0', 'Fit to width'], ['PageUp / PageDown', 'Previous / next page'], ['Home / End', 'First / last page'], ['G', 'Go to page…']]],
  ['App', [['K', 'Open the VIT Toolkit'], ['?', 'This cheat sheet']]],
];

function openSheet() {
  const wrap = api.h('div', 'keys');
  for (const [group, rows] of SHEET) {
    const sec = api.h('section');
    const h = api.h('h4'); h.textContent = group;
    const dl = api.h('dl');
    for (const [k, d] of rows) {
      const dt = api.h('dt');
      k.split(' ').forEach((part, i) => {
        if (i) dt.append(' ');
        if (part === '/') { dt.append(part); return; }
        const kb = api.h('kbd'); kb.textContent = part; dt.append(kb);
      });
      const dd = api.h('dd'); dd.textContent = d;
      dl.append(dt, dd);
    }
    sec.append(h, dl);
    wrap.append(sec);
  }
  api.dialog({ title: 'Keyboard shortcuts', wide: true, body: wrap });
}
api.openShortcuts = openSheet;

document.addEventListener('keydown', e => {
  if (document.querySelector('.modal.dlg') || !api.els.modal.hidden) return;
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (mod && k === 's') { e.preventDefault(); api.exportPdf(); return; }
  if (mod && k === 'o') { e.preventDefault(); api.els.pdfInput.click(); return; }
  if (mod || e.altKey || api.isField(document.activeElement) || st.editing) return;
  if (e.key === '?') { e.preventDefault(); openSheet(); return; }
  if (!st.pages.length) return;
  if (k === 't' && !st.selected) { e.preventDefault(); api.setTextMode(!st.textMode); return; }
  if (e.key === '+' || e.key === '=') { e.preventDefault(); api.setZoom(st.scale * 1.2); return; }
  if (e.key === '-' || e.key === '_') { e.preventDefault(); api.setZoom(st.scale / 1.2); return; }
  if (e.key === '0') { e.preventDefault(); api.els.zoomFit.click(); }
});

const help = api.h('button', 'btn icon');
help.type = 'button';
help.title = 'Keyboard shortcuts (?)';
help.setAttribute('aria-label', 'Keyboard shortcuts');
help.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>';
help.addEventListener('click', openSheet);
api.$('.export').prepend(help);

api.registerTool({
  id: 'shortcuts', section: 'app', icon: '⌨️', title: 'Keyboard shortcuts',
  desc: 'Work faster: press ? anytime', keywords: 'keys hotkeys help',
  run: openSheet,
});

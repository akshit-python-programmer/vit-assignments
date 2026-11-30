/* Quick inserts: today's date, your details, question labels, ticks and maths symbols */
const api = window.__vit;

const BUILTIN = [
  { group: 'You', items: [
    () => api.todayStr ? api.todayStr() : new Date().toLocaleDateString('en-GB'),
    () => { const p = api.profile(); return p.name ? `Name: ${p.name}` : ''; },
    () => { const p = api.profile(); return p.reg ? `Reg. No: ${p.reg}` : ''; },
    () => { const p = api.profile(); return p.name && p.reg ? `${p.name}\n${p.reg}` : ''; },
    () => { const a = api.assignment ? api.assignment() : {}; return a.course ? `${a.course}${a.courseTitle ? ` – ${a.courseTitle}` : ''}` : ''; },
    () => 'Signature: ____________________',
  ] },
  { group: 'Answers', items: ['Q1.', 'Q2.', 'Q3.', 'Ans:', 'Aim:', 'Procedure:', 'Code:', 'Output:', 'Result:', 'Inference:', 'Conclusion:', 'References:'] },
  { group: 'Marks', items: ['✓', '✗', '→', '⇒', '•', '★'] },
  { group: 'Maths', items: ['°', '±', '×', '÷', '≤', '≥', '≠', '≈', '∞', '√', '∑', '∫', 'π', 'θ', 'λ', 'µ', 'Ω', 'Δ', 'α', 'β', '²', '³'] },
];

function insert(text) {
  const f = api.focusPoint();
  if (!f) { api.toast('Open a PDF first (or start with a blank page).'); return; }
  const it = api.addText(f.pg, f.x, f.y, { text });
  api.measureText(it);
  it.x -= it.w / 2;
  api.clampItem(it, f.pg); api.placeItemEl(it);
  api.toast('Inserted — drag it where you need it', 1600);
}
api.insertSnippet = insert;

function openSnippets() {
  const custom = api.store.get('snippets', []);
  const wrap = api.h('div', 'snips');
  const render = () => {
    wrap.innerHTML = '<p>Click to drop it in the middle of the page you’re viewing.</p>';
    const groups = [...BUILTIN, { group: 'Yours', items: custom, mine: true }];
    for (const g of groups) {
      const values = g.items.map(x => (typeof x === 'function' ? x() : x)).filter(Boolean);
      if (!values.length && !g.mine) continue;
      const h = api.h('h4'); h.textContent = g.group;
      const row = api.h('div', 'chips');
      values.forEach((val, i) => {
        const b = api.h('button', 'chip snip'); b.type = 'button';
        b.textContent = val.replace(/\n/g, ' ⏎ ');
        b.title = val;
        b.addEventListener('click', () => { dlg.close(); insert(val); });
        if (g.mine) {
          const x = api.h('span', 'snip-x'); x.textContent = '×'; x.title = 'Remove';
          x.addEventListener('click', e => { e.stopPropagation(); custom.splice(i, 1); api.store.set('snippets', custom); render(); });
          b.append(x);
        }
        row.append(b);
      });
      wrap.append(h, row);
    }
    const add = api.h('form', 'snip-add');
    add.innerHTML = '<input placeholder="Save your own snippet, e.g. a lab batch or a standard reference" aria-label="New snippet"><button class="btn" type="submit">Save</button>';
    add.addEventListener('submit', e => {
      e.preventDefault();
      const v = add.querySelector('input').value.trim();
      if (!v) return;
      custom.push(v); api.store.set('snippets', custom); render();
      wrap.querySelector('.snip-add input').focus();
    });
    wrap.append(add);
  };
  render();
  const dlg = api.dialog({ title: 'Quick insert', wide: true, body: wrap });
}

api.registerTool({
  id: 'snippets', section: 'insert', icon: '⚡', title: 'Quick insert',
  desc: 'Date, name, Q1./Ans:, ✓, maths symbols, your snippets', keywords: 'date symbol tick maths text',
  needsDoc: true, run: openSnippets,
});

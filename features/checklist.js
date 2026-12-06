/* Pre-submission checklist: catches the classic VTOP mistakes before you download */
const api = window.__vit;
const st = api.state;

function checks() {
  const prof = api.profile();
  const out = [];
  const has = tag => st.items.some(i => i.tag === tag);
  const reg = (prof.reg || '').toUpperCase();
  const regOnPages = reg && st.items.some(i => i.type === 'text' && i.text.toUpperCase().includes(reg));
  out.push({ ok: !!prof.name && api.isValidReg(prof.reg), label: 'Student profile filled in', tool: 'profile', fix: 'Fill in' });
  out.push({ ok: has('cover'), label: 'Cover page with your details', tool: 'cover', fix: 'Add cover', soft: true });
  out.push({ ok: has('stamp') || regOnPages, label: 'Register number appears in the document', tool: 'stamp', fix: 'Stamp pages' });
  out.push({ ok: has('pagenum') || st.pages.length < 3, label: 'Page numbers', tool: 'pagenum', fix: 'Add numbers', soft: true });
  const blanks = st.pages.filter(pg => pg.src == null && !st.items.some(i => i.pageId === pg.id));
  out.push({ ok: !blanks.length, label: blanks.length ? `${blanks.length} empty blank page${blanks.length > 1 ? 's' : ''}` : 'No empty pages', fix: 'Remove them', act: () => { blanks.forEach(pg => st.pages.splice(st.pages.indexOf(pg), 1)); api.rebuildDOM(); api.emit('pages-changed', { reason: 'cleanup' }); } });
  const name = api.fileName();
  const vtopName = !!(api.hooks.fileName && api.hooks.fileName(st));
  out.push({ ok: vtopName, label: vtopName ? `File name: ${name}` : `File name: ${name} (not VTOP-style)`, tool: 'filename', fix: 'Set up', soft: true });
  const limit = parseFloat(api.els.limit.value);
  out.push({ ok: limit <= 4, label: `Size limit ${limit} MB${limit > 4 ? ' — VTOP usually rejects files over 4 MB' : ''}`, fix: 'Set 4 MB', act: () => { api.els.limit.value = 4; api.els.limit.dispatchEvent(new Event('change')); } });
  return out;
}
api.submissionChecks = checks;

function show({ fromExport }) {
  return new Promise(resolve => {
    let decided = false;
    const wrap = api.h('div', 'chk');
    const render = () => {
      wrap.innerHTML = '';
      const list = api.h('ul', 'chk-list');
      for (const c of checks()) {
        const li = api.h('li', c.ok ? 'ok' : c.soft ? 'soft' : 'bad');
        li.innerHTML = '<span class="chk-ic" aria-hidden="true"></span><span class="chk-l"></span>';
        li.querySelector('.chk-ic').textContent = c.ok ? '✓' : c.soft ? '•' : '!';
        li.querySelector('.chk-l').textContent = c.label;
        if (!c.ok && (c.tool || c.act)) {
          const b = api.h('button', 'pb-btn'); b.type = 'button'; b.textContent = c.fix;
          b.addEventListener('click', () => {
            if (c.act) { c.act(); render(); return; }
            decided = true; dlg.close(); resolve(false); api.runTool(c.tool);
          });
          li.append(b);
        }
        list.append(li);
      }
      const off = api.h('label', 'fld check');
      off.innerHTML = '<input type="checkbox"> Don’t show this before every download';
      off.querySelector('input').checked = !!api.store.get('checklist-off', false);
      off.querySelector('input').addEventListener('change', e => api.store.set('checklist-off', e.target.checked));
      wrap.append(list, off);
    };
    render();
    const dlg = api.dialog({
      title: 'Before you submit on VTOP',
      body: wrap,
      onClose: () => { if (!decided) resolve(false); },
      actions: fromExport
        ? [{ label: 'Back to editing', onClick: () => { decided = true; resolve(false); } }, { label: 'Download', primary: true, onClick: () => { decided = true; resolve(true); } }]
        : [{ label: 'Close', onClick: () => { decided = true; resolve(false); } }],
    });
  });
}

api.hooks.beforeExport.push(async () => {
  if (api.store.get('checklist-off', false)) return true;
  const c = checks();
  if (c.every(x => x.ok || x.soft)) return true;     // nothing important missing: don't nag
  return show({ fromExport: true });
});

api.registerTool({
  id: 'checklist', section: 'assignment', icon: '✅', title: 'Submission checklist',
  desc: 'Catch missing reg. no., empty pages, bad file names', keywords: 'check review submit vtop',
  needsDoc: true, run: () => show({ fromExport: false }),
});

/* VTOP-friendly download names such as 23BCE1234_BCSE302L_DA1.pdf */
const api = window.__vit;

const SHORT = {
  'Digital Assignment - 1': 'DA1', 'Digital Assignment - 2': 'DA2', 'Digital Assignment - 3': 'DA3',
  'Lab Assessment': 'LabAssessment', 'Lab Record': 'LabRecord', 'Project Report': 'Project',
  'Case Study': 'CaseStudy', 'Mini Project': 'MiniProject', 'Seminar Report': 'Seminar',
};
const PRESETS = [
  ['{reg}_{course}_{type}', '23BCE1234_BCSE302L_DA1'],
  ['{reg}_{type}', '23BCE1234_DA1'],
  ['{course}_{type}_{reg}', 'BCSE302L_DA1_23BCE1234'],
  ['{reg}_{name}_{course}_{type}', '23BCE1234_AkshitKumar_BCSE302L_DA1'],
  ['{file}_final', 'original-name_final'],
];
const DEFAULT = { enabled: true, tpl: PRESETS[0][0], spaces: '_' };

const settings = () => ({ ...DEFAULT, ...api.store.get('filename', {}) });

function build(tpl, st, opts = settings()) {
  const p = api.profile ? api.profile() : {};
  const a = api.assignment ? api.assignment() : {};
  const d = new Date();
  const tokens = {
    reg: p.reg, name: (p.name || '').replace(/\s+/g, opts.spaces === '' ? '' : ' '),
    course: a.course, type: SHORT[a.type] || (a.type || '').replace(/\s+/g, ''),
    slot: (a.slot || '').replace(/\+/g, '-'), file: st.name,
    date: `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`,
  };
  let missing = false;
  let out = tpl.replace(/\{(\w+)\}/g, (_, k) => { const v = tokens[k.toLowerCase()]; if (!v) missing = true; return v || ''; });
  out = out.replace(/\s+/g, opts.spaces).replace(/[_-]{2,}/g, m => m[0]).replace(/^[_-]+|[_-]+$/g, '');
  return { name: out, missing };
}
api.buildFileName = build;

api.hooks.fileName = st => {
  const s = settings();
  if (!s.enabled) return '';
  const { name, missing } = build(s.tpl, st, s);
  return missing ? '' : name;   // half-filled names are worse than the original
};

function refreshTitle() { api.els.btnDownload.title = `Downloads as ${api.fileName()}`; }
['profile-changed', 'assignment-changed', 'doc-opened', 'filename-changed'].forEach(e => api.on(e, refreshTitle));
refreshTitle();

function openNaming() {
  const f = api.form([
    { name: 'enabled', label: 'Name downloads automatically', type: 'checkbox' },
    { name: 'tpl', label: 'Pattern', full: true, hint: 'Tokens: {reg} {name} {course} {type} {slot} {date} {file}' },
    { name: 'spaces', label: 'Replace spaces with', type: 'select', options: [['_', 'Underscore _'], ['-', 'Hyphen -'], ['', 'Nothing']] },
  ], settings());
  const presets = api.h('div', 'chips');
  for (const [tpl, ex] of PRESETS) {
    const b = api.h('button', 'chip'); b.type = 'button'; b.textContent = ex; b.title = tpl;
    b.addEventListener('click', () => { f.inputs.get('tpl').value = tpl; upd(); });
    presets.append(b);
  }
  const out = api.h('p');
  const upd = () => {
    const v = f.values();
    const r = build(v.tpl, api.state, v);
    out.innerHTML = 'Your next download: <code class="preview"></code>';
    out.querySelector('code').textContent = v.enabled && r.name ? `${r.name}.pdf` : `${api.state.name}_final.pdf`;
    if (r.missing && v.enabled) out.append(' — some details are missing, so the original name is used until you fill your profile / cover page.');
  };
  f.el.addEventListener('input', upd); f.el.addEventListener('change', upd);
  const wrap = api.h('div');
  const p = api.h('p'); p.textContent = 'VTOP shows the file name to your faculty. A clean name with your register number avoids mix-ups.';
  wrap.append(p, presets, f.el, out);
  upd();
  api.dialog({
    title: 'Download file name', body: wrap,
    actions: [{ label: 'Cancel' }, { label: 'Save', primary: true, onClick: () => { api.store.set('filename', f.values()); api.emit('filename-changed'); api.toast(`Downloads will be named ${api.fileName()}`); } }],
  });
}

api.registerTool({
  id: 'filename', section: 'assignment', icon: '🗂️', title: 'VTOP file name',
  desc: 'e.g. 23BCE1234_BCSE302L_DA1.pdf', keywords: 'rename download naming',
  run: openNaming,
});

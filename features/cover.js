/* VIT-style cover page for Digital Assignments, lab records and reports */
const api = window.__vit;

const INSTITUTE = {
  Vellore: 'VELLORE INSTITUTE OF TECHNOLOGY',
  Chennai: 'VELLORE INSTITUTE OF TECHNOLOGY, CHENNAI',
  'AP (Amaravati)': 'VIT-AP UNIVERSITY',
  Bhopal: 'VIT BHOPAL UNIVERSITY',
};
const SCHOOL_NAMES = {
  SCOPE: 'School of Computer Science and Engineering',
  SENSE: 'School of Electronics Engineering',
  SELECT: 'School of Electrical Engineering',
  SMEC: 'School of Mechanical Engineering',
  SCHEME: 'School of Chemical Engineering',
  SBST: 'School of Bio Sciences and Technology',
  SAS: 'School of Advanced Sciences',
  SCE: 'School of Civil Engineering',
  SSL: 'School of Social Sciences and Languages',
  VITBS: 'VIT Business School',
  VAIAL: 'School of Agricultural Innovations and Advanced Learning',
  'V-SIGN': 'School of Design',
  'V-SPARC': 'School of Planning and Architecture',
};
const TYPES = ['Digital Assignment - 1', 'Digital Assignment - 2', 'Digital Assignment - 3', 'Lab Assessment', 'Lab Record', 'Project Report', 'Case Study', 'Mini Project', 'Seminar Report'];

/** Fall: Jul–Dec, Winter: Jan–Jun (VIT academic calendar). */
export function currentSemester(d = new Date()) {
  const y = d.getFullYear(), m = d.getMonth();
  return m >= 6 ? `Fall Semester ${y}-${String(y + 1).slice(2)}` : `Winter Semester ${y - 1}-${String(y).slice(2)}`;
}
api.currentSemester = currentSemester;
const today = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`; };
api.todayStr = today;

/** Last assignment details, shared with file naming and the checklist. */
api.assignment = () => ({ type: TYPES[0], course: '', courseTitle: '', title: '', slot: '', faculty: '', semester: currentSemester(), ...api.store.get('assignment', {}) });

function borderCanvas(w, hgt) {
  const k = 2, c = api.canvasOf(Math.round(w * k), Math.round(hgt * k)), x = c.getContext('2d');
  x.scale(k, k);
  x.strokeStyle = '#1f2a5a';
  x.lineWidth = 2.4; x.strokeRect(26, 26, w - 52, hgt - 52);
  x.lineWidth = 0.8; x.strokeRect(31, 31, w - 62, hgt - 62);
  // thin rule under the header
  x.lineWidth = 1.2; x.beginPath(); x.moveTo(70, 168); x.lineTo(w - 70, 168); x.stroke();
  return c;
}

function centered(pg, text, y, style) {
  const it = api.placeText(pg, text, { y, align: 'center', tag: 'cover', ...style });
  const maxW = pg.w - 110;
  if (it.w > maxW) { it.size = Math.max(7, it.size * maxW / it.w); api.placeItemEl(it); it.x = (pg.w - it.w) / 2; api.placeItemEl(it); }
  return it;
}

function findCoverPage() {
  const it = api.state.items.find(i => i.tag === 'cover');
  return it ? api.pageById(it.pageId) : null;
}

async function buildCover(v, prof) {
  const st = api.state;
  const old = findCoverPage();
  if (old) {
    st.items.filter(i => i.pageId === old.id).forEach(i => api.removeItem(i));
    if (old.src == null) st.pages.splice(st.pages.indexOf(old), 1);
    api.cleanupGenerated();
  }
  if (!st.pages.length) api.startBlank();
  const pg = api.blankPageRecord(api.A4[0], api.A4[1]);
  st.pages.unshift(pg);
  api.rebuildDOM();

  if (v.border) {
    const rec = await api.canvasToImage(borderCanvas(pg.w, pg.h), 'cover-border.png');
    const im = api.placeImage(rec, pg, pg.w / 2, pg.h / 2);
    Object.assign(im, { x: 0, y: 0, w: pg.w, h: pg.h, tag: 'cover', locked: true });
    im.el.classList.add('locked');
    api.placeItemEl(im);
  }
  const font = v.font || 'times';
  centered(pg, INSTITUTE[prof.campus] || INSTITUTE.Vellore, 70, { size: 20, bold: true, font, color: '#1f2a5a' });
  if (prof.school) centered(pg, SCHOOL_NAMES[prof.school.toUpperCase()] ? `${SCHOOL_NAMES[prof.school.toUpperCase()]} (${prof.school.toUpperCase()})` : prof.school, 100, { size: 13, font, color: '#1f2a5a' });
  centered(pg, v.semester, 124, { size: 12, font, color: '#344054' });

  centered(pg, v.type.toUpperCase(), 236, { size: 26, bold: true, font });
  let y = 282;
  if (v.course || v.courseTitle) { centered(pg, [v.course, v.courseTitle].filter(Boolean).join(' – '), y, { size: 16, bold: true, font }); y += 30; }
  if (v.title) { centered(pg, v.title, y, { size: 14, font, color: '#344054' }); y += 26; }

  const rows = [
    ['Submitted by'],
    ['Name', prof.name],
    ['Register No.', prof.reg],
    ['Programme', prof.programme],
    ['Slot', v.slot],
    ...(v.phone && prof.phone ? [['Phone', prof.phone]] : []),
    ['Submitted to'],
    ['Faculty', v.faculty],
    ['Date', v.date || today()],
  ];
  y = Math.max(y + 60, 430);
  const x1 = 120, x2 = 250;
  for (const [label, val] of rows) {
    if (val === undefined) {          // section heading
      if (label === 'Submitted to') y += 12;
      api.placeText(pg, label, { x: x1 - 20, y, tag: 'cover', size: 13, bold: true, font, color: '#1f2a5a' });
      y += 26;
      continue;
    }
    if (!val) continue;
    api.placeText(pg, label, { x: x1, y, tag: 'cover', size: 13, bold: true, font });
    api.placeText(pg, `:  ${val}`, { x: x2, y, tag: 'cover', size: 13, font });
    y += 24;
  }
  api.select(null);
  api.emit('pages-changed', { reason: 'cover' });
  api.emit('items-changed', { reason: 'cover' });
  api.els.viewer.scrollTo({ top: 0, behavior: 'smooth' });
  return pg;
}
api.buildCover = buildCover;

function openCover() {
  const prof = api.profile();
  const a = api.assignment();
  const f = api.form([
    { name: 'type', label: 'Assignment type', type: 'select', options: TYPES },
    { name: 'semester', label: 'Semester' },
    { name: 'course', label: 'Course code', placeholder: 'BCSE302L', upper: true },
    { name: 'courseTitle', label: 'Course title', placeholder: 'Database Systems' },
    { name: 'title', label: 'Assignment topic (optional)', placeholder: 'ER modelling of a library system', full: true },
    { name: 'slot', label: 'Slot', placeholder: 'A1+TA1', upper: true },
    { name: 'faculty', label: 'Faculty', placeholder: 'Dr. …' },
    { name: 'date', label: 'Submission date', value: today() },
    { name: 'font', label: 'Font', type: 'select', options: [['times', 'Serif (Times)'], ['helv', 'Sans (Helvetica)']] },
    { name: 'border', label: 'Decorative page border', type: 'checkbox', value: true },
    { name: 'phone', label: 'Print my phone number', type: 'checkbox', value: false },
  ], { ...a, date: today() });
  const wrap = api.h('div');
  const p = api.h('p');
  p.innerHTML = prof.name && prof.reg
    ? `Cover for <b></b>. Everything is editable on the page afterwards.`
    : 'Tip: fill in your <button type="button" class="linkish">student profile</button> first so your name and register number appear.';
  if (prof.name) p.querySelector('b').textContent = `${prof.name} (${prof.reg})`;
  p.querySelector('.linkish')?.addEventListener('click', () => { dlg.close(); api.openProfile(); });
  wrap.append(p, f.el);
  const dlg = api.dialog({
    title: 'VIT cover page', wide: true, body: wrap,
    actions: [
      { label: 'Cancel' },
      {
        label: findCoverPage() ? 'Replace cover page' : 'Add cover page', primary: true,
        onClick: async () => {
          const v = f.values();
          const { date, font, border, phone, ...keep } = v;
          api.store.set('assignment', keep);
          api.emit('assignment-changed', keep);
          await buildCover(v, api.profile());
          api.toast('Cover page added as page 1 — click any line to edit it');
        },
      },
    ],
  });
}

api.registerTool({
  id: 'cover', section: 'assignment', icon: '📄', title: 'VIT cover page',
  desc: 'DA / lab record front page with your details', keywords: 'front page title digital assignment da',
  run: openCover,
});

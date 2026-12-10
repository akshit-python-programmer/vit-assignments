/* GPA / CGPA calculator on VIT's 10-point grading (S A B C D E F N) */
const api = window.__vit;

export const POINTS = { S: 10, A: 9, B: 8, C: 7, D: 6, E: 5, F: 0, N: 0 };
const DEFAULT_ROWS = [{ course: '', credits: 4, grade: 'A' }, { course: '', credits: 3, grade: 'B' }, { course: '', credits: 2, grade: 'S' }];

/** Returns { gpa, credits, points } for rows with credits > 0. */
export function gpaOf(rows) {
  let c = 0, p = 0;
  for (const r of rows) {
    const cr = Number(r.credits);
    if (!(cr > 0) || !(r.grade in POINTS)) continue;
    c += cr; p += cr * POINTS[r.grade];
  }
  return { gpa: c ? p / c : 0, credits: c, points: p };
}
export function cgpaOf(prevCgpa, prevCredits, sem) {
  const pc = Number(prevCredits) || 0, pg = Number(prevCgpa) || 0;
  const total = pc + sem.credits;
  return total ? (pg * pc + sem.points) / total : 0;
}
/** GPA needed this semester (over semCredits) to reach a target CGPA. */
export function neededGpa(target, prevCgpa, prevCredits, semCredits) {
  const pc = Number(prevCredits) || 0;
  if (!(semCredits > 0)) return NaN;
  return (target * (pc + semCredits) - (Number(prevCgpa) || 0) * pc) / semCredits;
}
api.gpa = { POINTS, gpaOf, cgpaOf, neededGpa };

function openGpa() {
  const saved = api.store.get('gpa', { rows: DEFAULT_ROWS, prevCgpa: '', prevCredits: '', target: '' });
  const rows = saved.rows.length ? saved.rows : DEFAULT_ROWS;
  const wrap = api.h('div', 'gpa');
  wrap.innerHTML = `
    <table class="gpa-t"><thead><tr><th>Course</th><th>Credits</th><th>Grade</th><th></th></tr></thead><tbody></tbody></table>
    <button type="button" class="btn" data-a="add">+ Add course</button>
    <div class="gpa-prev form-grid">
      <label class="fld"><span>CGPA so far</span><input name="prevCgpa" type="number" min="0" max="10" step="0.01" placeholder="e.g. 8.42"></label>
      <label class="fld"><span>Credits completed</span><input name="prevCredits" type="number" min="0" max="300" step="0.5" placeholder="e.g. 68"></label>
      <label class="fld full"><span>Target CGPA (optional)</span><input name="target" type="number" min="0" max="10" step="0.01" placeholder="e.g. 9.00"></label>
    </div>
    <div class="gpa-out" aria-live="polite"></div>
    <p class="gpa-note">S=10 · A=9 · B=8 · C=7 · D=6 · E=5 · F/N=0. F and N count in GPA with their credits. Unofficial — VTOP's grade history is the source of truth.</p>`;
  const tbody = wrap.querySelector('tbody');
  const out = wrap.querySelector('.gpa-out');
  const prev = n => wrap.querySelector(`[name=${n}]`);
  prev('prevCgpa').value = saved.prevCgpa; prev('prevCredits').value = saved.prevCredits; prev('target').value = saved.target;

  const addRow = (r = { course: '', credits: 3, grade: 'A' }) => {
    const tr = api.h('tr');
    tr.innerHTML = `<td><input class="c" placeholder="BCSE302L" aria-label="Course"></td>
      <td><input class="cr" type="number" min="0" max="30" step="0.5" aria-label="Credits"></td>
      <td><select class="g" aria-label="Grade">${Object.keys(POINTS).map(g => `<option>${g}</option>`).join('')}</select></td>
      <td><button type="button" class="pb-btn danger" aria-label="Remove course">✕</button></td>`;
    tr.querySelector('.c').value = r.course; tr.querySelector('.cr').value = r.credits; tr.querySelector('.g').value = r.grade;
    tr.querySelector('button').addEventListener('click', () => { tr.remove(); calc(); });
    tbody.append(tr);
  };
  const read = () => [...tbody.rows].map(tr => ({ course: tr.querySelector('.c').value.trim().toUpperCase(), credits: parseFloat(tr.querySelector('.cr').value) || 0, grade: tr.querySelector('.g').value }));
  const calc = () => {
    const rs = read();
    const sem = gpaOf(rs);
    const pc = parseFloat(prev('prevCredits').value), pg = parseFloat(prev('prevCgpa').value), tg = parseFloat(prev('target').value);
    const parts = [`<div><small>Semester GPA</small><b>${sem.credits ? sem.gpa.toFixed(2) : '—'}</b><small>${sem.credits} credits</small></div>`];
    if (pc > 0 && pg > 0) parts.push(`<div><small>New CGPA</small><b>${cgpaOf(pg, pc, sem).toFixed(2)}</b><small>${pc + sem.credits} credits</small></div>`);
    if (tg > 0 && sem.credits) {
      const need = neededGpa(tg, pg || 0, pc || 0, sem.credits);
      parts.push(`<div><small>Needed this sem for ${tg.toFixed(2)}</small><b>${need > 10 ? 'Not reachable' : need <= 0 ? 'Already there' : need.toFixed(2)}</b><small>GPA over ${sem.credits} credits</small></div>`);
    }
    out.innerHTML = parts.join('');
    api.store.set('gpa', { rows: rs, prevCgpa: prev('prevCgpa').value, prevCredits: prev('prevCredits').value, target: prev('target').value });
  };
  rows.forEach(addRow);
  wrap.querySelector('[data-a=add]').addEventListener('click', () => { addRow(); calc(); tbody.rows[tbody.rows.length - 1].querySelector('.c').focus(); });
  wrap.addEventListener('input', calc);
  wrap.addEventListener('change', calc);
  calc();
  api.dialog({ title: 'GPA & CGPA calculator', wide: true, body: wrap });
}

api.registerTool({
  id: 'gpa', section: 'campus', icon: '📊', title: 'GPA / CGPA calculator',
  desc: 'VIT 10-point grading, target CGPA planner', keywords: 'grade cgpa sgpa marks credits',
  run: openGpa,
});

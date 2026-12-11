/* Attendance planner for the 75% rule: how many classes you can miss, or must attend */
const api = window.__vit;

/** For attended/total and a required fraction, returns { pct, canMiss, mustAttend }. */
export function attendance(attended, total, req = 0.75) {
  attended = Math.max(0, Math.floor(attended)); total = Math.max(attended, Math.floor(total));
  const pct = total ? attended / total : 0;
  const canMiss = total ? Math.max(0, Math.floor(attended / req - total + 1e-9)) : 0;
  const mustAttend = pct >= req ? 0 : Math.ceil((req * total - attended) / (1 - req) - 1e-9);
  return { pct, canMiss, mustAttend };
}
api.attendance = attendance;

const DEFAULT = [{ course: 'Theory', attended: 30, total: 38 }, { course: 'Lab', attended: 10, total: 14 }];

function openAttendance() {
  const saved = api.store.get('attendance', { rows: DEFAULT, req: 75 });
  const wrap = api.h('div', 'att');
  wrap.innerHTML = `
    <p>VIT requires 75% attendance in each course to sit for the FAT. Enter what VTOP shows under Attendance.</p>
    <label class="fld att-req"><span>Required %</span><input name="req" type="number" min="1" max="100" step="1"></label>
    <div class="att-list"></div>
    <button type="button" class="btn" data-a="add">+ Add course</button>
    <p class="gpa-note">Unofficial estimate — VTOP's attendance is the source of truth; labs may count each session differently.</p>`;
  const list = wrap.querySelector('.att-list');
  const reqIn = wrap.querySelector('[name=req]');
  reqIn.value = saved.req;
  const addRow = (r = { course: '', attended: 0, total: 0 }) => {
    const row = api.h('div', 'att-row');
    row.innerHTML = `<input class="c" placeholder="Course" aria-label="Course">
      <label><input class="a" type="number" min="0" step="1" aria-label="Classes attended"><span>/</span><input class="t" type="number" min="0" step="1" aria-label="Total classes"></label>
      <div class="att-res"><div class="att-bar"><i></i></div><b></b><small></small></div>
      <button type="button" class="pb-btn danger" aria-label="Remove">✕</button>`;
    row.querySelector('.c').value = r.course; row.querySelector('.a').value = r.attended; row.querySelector('.t').value = r.total;
    row.querySelector('button').addEventListener('click', () => { row.remove(); calc(); });
    list.append(row);
  };
  const calc = () => {
    const req = api.clamp((parseFloat(reqIn.value) || 75) / 100, 0.01, 1);
    const rows = [];
    for (const row of list.children) {
      const a = parseFloat(row.querySelector('.a').value) || 0, t = parseFloat(row.querySelector('.t').value) || 0;
      rows.push({ course: row.querySelector('.c').value.trim(), attended: a, total: t });
      const r = attendance(a, t, req);
      const ok = r.pct >= req;
      row.classList.toggle('bad', t > 0 && !ok);
      row.classList.toggle('edge', t > 0 && ok && r.canMiss === 0);
      row.querySelector('.att-bar i').style.width = `${Math.min(100, r.pct * 100)}%`;
      row.querySelector('b').textContent = t ? `${(r.pct * 100).toFixed(1)}%` : '—';
      row.querySelector('small').textContent = !t ? '' : ok
        ? (r.canMiss ? `Can miss ${r.canMiss} more` : 'On the edge — don’t miss the next one')
        : `Attend the next ${r.mustAttend} in a row`;
    }
    api.store.set('attendance', { rows, req: reqIn.value });
  };
  (saved.rows.length ? saved.rows : DEFAULT).forEach(addRow);
  wrap.querySelector('[data-a=add]').addEventListener('click', () => { addRow(); calc(); list.lastChild.querySelector('.c').focus(); });
  wrap.addEventListener('input', calc);
  calc();
  api.dialog({ title: 'Attendance planner', wide: true, body: wrap });
}

api.registerTool({
  id: 'attendance', section: 'campus', icon: '🗓️', title: 'Attendance planner',
  desc: '75% rule: how many classes you can miss', keywords: 'bunk attendance fat debar percentage',
  run: openAttendance,
});

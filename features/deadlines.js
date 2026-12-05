/* DA / lab / project deadline tracker with countdowns and calendar export */
const api = window.__vit;

const load = () => api.store.get('deadlines', []);
const save = list => { api.store.set('deadlines', list); refresh(); };

function rel(ms) {
  const abs = Math.abs(ms), m = Math.round(abs / 60000), hgt = Math.floor(m / 60), d = Math.floor(hgt / 24);
  const s = d >= 2 ? `${d} days` : d === 1 ? `1 day ${hgt % 24} h` : hgt >= 1 ? `${hgt} h ${m % 60} min` : `${m} min`;
  return ms >= 0 ? `in ${s}` : `${s} ago`;
}
const fmt = iso => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function urgent(list = load()) {
  const now = Date.now();
  return list.filter(d => !d.done && new Date(d.due) - now < 72 * 3600e3);
}

function ics(d) {
  const z = t => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = s => String(s || '').replace(/[\;,]/g, m => `\\${m}`).replace(/\n/g, '\\n');
  const start = new Date(new Date(d.due).getTime() - 3600e3);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VIT Assignment PDF Editor//EN', 'BEGIN:VEVENT',
    `UID:${d.id}@vitass`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(start)}`, `DTEND:${z(d.due)}`,
    `SUMMARY:${esc(`${d.course} ${d.title}`.trim())} due`, `DESCRIPTION:${esc('Submit on VTOP before the deadline.')}`,
    'BEGIN:VALARM', 'TRIGGER:-PT12H', 'ACTION:DISPLAY', 'DESCRIPTION:Assignment due in 12 hours', 'END:VALARM',
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Assignment due in 2 hours', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
function downloadIcs(d) {
  const a = api.h('a');
  a.href = URL.createObjectURL(new Blob([ics(d)], { type: 'text/calendar' }));
  a.download = `${(d.course || 'deadline').replace(/\W+/g, '_')}_${(d.title || '').replace(/\W+/g, '_')}.ics`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function defaultDue() {
  const d = new Date(Date.now() + 7 * 864e5); d.setHours(23, 59, 0, 0);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function openDeadlines() {
  const a = api.assignment ? api.assignment() : {};
  const wrap = api.h('div', 'dl');
  const f = api.form([
    { name: 'course', label: 'Course', placeholder: 'BCSE302L', upper: true, value: a.course || '' },
    { name: 'title', label: 'What', type: 'select', options: ['DA 1', 'DA 2', 'DA 3', 'Lab assessment', 'Lab record', 'Project review', 'Quiz', 'CAT 1', 'CAT 2', 'FAT', 'Other'] },
    { name: 'due', label: 'Due', type: 'datetime-local', value: defaultDue(), full: true },
  ]);
  const add = api.h('button', 'btn primary'); add.type = 'button'; add.textContent = 'Add deadline';
  const list = api.h('ul', 'dl-list');
  const render = () => {
    const items = load().sort((x, y) => (x.done - y.done) || (new Date(x.due) - new Date(y.due)));
    list.innerHTML = items.length ? '' : '<li class="dl-empty">No deadlines yet. VTOP shows them under Academics → Digital Assignment upload — add yours here to get a countdown.</li>';
    const now = Date.now();
    for (const d of items) {
      const ms = new Date(d.due) - now;
      const li = api.h('li', `dl-item${d.done ? ' done' : ms < 0 ? ' late' : ms < 72 * 3600e3 ? ' soon' : ''}`);
      li.innerHTML = '<input type="checkbox" aria-label="Done"><div class="dl-main"><b></b><small></small></div><span class="dl-rel"></span><button class="pb-btn" data-a="ics" title="Add to calendar (.ics with reminders)">📅</button><button class="pb-btn danger" data-a="del" title="Delete" aria-label="Delete">✕</button>';
      li.querySelector('input').checked = !!d.done;
      li.querySelector('b').textContent = `${d.course} ${d.title}`.trim();
      li.querySelector('small').textContent = fmt(d.due);
      li.querySelector('.dl-rel').textContent = d.done ? 'submitted ✓' : rel(ms);
      li.querySelector('input').addEventListener('change', e => { const all = load(); const x = all.find(y => y.id === d.id); x.done = e.target.checked; save(all); render(); });
      li.querySelector('[data-a=ics]').addEventListener('click', () => downloadIcs(d));
      li.querySelector('[data-a=del]').addEventListener('click', () => { save(load().filter(y => y.id !== d.id)); render(); });
      list.append(li);
    }
  };
  add.addEventListener('click', () => {
    const v = f.values();
    if (!v.due || Number.isNaN(new Date(v.due).getTime())) { api.toast('Pick a due date and time'); return; }
    save([...load(), { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, course: v.course, title: v.title, due: v.due, done: false }]);
    render();
    api.toast('Deadline added');
  });
  const row = api.h('div', 'dl-add'); row.append(f.el, add);
  wrap.append(row, list);
  render();
  const timer = setInterval(render, 30000);
  api.dialog({ title: 'Deadlines', wide: true, body: wrap, onClose: () => clearInterval(timer) });
}

/* reminder strip on the start screen + badge on the Toolkit button */
const strip = api.h('button', 'dl-strip');
strip.type = 'button';
strip.hidden = true;
strip.addEventListener('click', openDeadlines);
api.els.dropzone.append(strip);
function refresh() {
  const u = urgent();
  api.setBadge(u.length);
  const next = load().filter(d => !d.done).sort((x, y) => new Date(x.due) - new Date(y.due))[0];
  strip.hidden = !next;
  if (next) {
    const ms = new Date(next.due) - Date.now();
    strip.className = `dl-strip${ms < 0 ? ' late' : ms < 72 * 3600e3 ? ' soon' : ''}`;
    strip.textContent = `⏰ Next: ${`${next.course} ${next.title}`.trim()} due ${rel(ms)}${u.length > 1 ? ` · ${u.length} due soon` : ''}`;
  }
}
refresh();
setInterval(refresh, 60000);
api.deadlines = { load, urgent, ics };

api.registerTool({
  id: 'deadlines', section: 'campus', icon: '⏰', title: 'Deadlines',
  desc: 'DA / lab / CAT countdowns, add to calendar', keywords: 'due date reminder countdown calendar ics',
  run: openDeadlines,
});

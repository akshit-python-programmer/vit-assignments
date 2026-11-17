/* Student profile: saved once, reused by the cover page, name stamp, file names… */
const api = window.__vit;

const REG_RE = /^\d{2}[A-Z]{3}\d{4}$/;
const SCHOOLS = ['SCOPE', 'SENSE', 'SELECT', 'SMEC', 'SCHEME', 'SBST', 'SAS', 'SCE', 'SSL', 'VITBS', 'VAIAL', 'V-SIGN', 'V-SPARC'];
const EMPTY = { name: '', reg: '', programme: '', school: '', campus: 'Vellore', phone: '' };

api.profile = () => ({ ...EMPTY, ...api.store.get('profile', {}) });
api.saveProfile = p => { api.store.set('profile', { ...api.profile(), ...p }); api.emit('profile-changed', api.profile()); };
api.isValidReg = r => REG_RE.test(String(r || '').trim().toUpperCase());

function openProfile() {
  const f = api.form([
    { name: 'name', label: 'Full name', placeholder: 'As on your ID card', full: true },
    { name: 'reg', label: 'Register number', placeholder: '23BCE1234', upper: true, pattern: '\\d{2}[A-Z]{3}\\d{4}', hint: 'Format: 2 digits, 3 letters, 4 digits' },
    { name: 'programme', label: 'Programme', placeholder: 'B.Tech CSE' },
    { name: 'school', label: 'School', placeholder: 'SCOPE' },
    { name: 'campus', label: 'Campus', type: 'select', options: ['Vellore', 'Chennai', 'AP (Amaravati)', 'Bhopal'] },
    { name: 'phone', label: 'Phone (optional)', type: 'tel', placeholder: 'Only printed if you choose to', full: true },
  ], api.profile());
  const dl = api.h('datalist'); dl.id = 'schoolList';
  for (const s of SCHOOLS) { const o = api.h('option'); o.value = s; dl.append(o); }
  f.inputs.get('school').setAttribute('list', 'schoolList');
  const wrap = api.h('div');
  const p = api.h('p'); p.textContent = 'Saved only in this browser. Used to fill cover pages, name stamps and file names for you.';
  wrap.append(p, f.el, dl);
  api.dialog({
    title: 'Your student profile',
    body: wrap,
    actions: [
      { label: 'Cancel' },
      {
        label: 'Save profile', primary: true,
        onClick: () => {
          const v = f.values();
          v.reg = v.reg.toUpperCase();
          if (v.reg && !api.isValidReg(v.reg)) { api.toast('That register number looks off — expected something like 23BCE1234.', 3500); f.inputs.get('reg').focus(); return false; }
          api.saveProfile(v);
          api.toast(v.name ? `Saved. Hi ${v.name.split(' ')[0]}!` : 'Profile saved');
        },
      },
    ],
  });
}
api.openProfile = openProfile;

api.registerTool({
  id: 'profile', section: 'you', icon: '🎓', title: 'Student profile',
  desc: 'Name, register number, programme, school', keywords: 'reg number name details',
  run: openProfile,
});

/* Friendly greeting on the start screen */
const greet = api.h('p', 'greet');
api.els.dropzone.querySelector('h1').before(greet);
function renderGreeting() {
  const p = api.profile();
  if (p.name) {
    greet.textContent = `Hi ${p.name.split(' ')[0]}${p.reg ? ` · ${p.reg}` : ''}`;
  } else {
    greet.innerHTML = '';
    const b = api.h('button', 'linkish'); b.type = 'button'; b.textContent = 'Set up your student profile';
    b.addEventListener('click', openProfile);
    greet.append(b, document.createTextNode(' to auto-fill cover pages and name stamps'));
  }
}
renderGreeting();
api.on('profile-changed', renderGreeting);

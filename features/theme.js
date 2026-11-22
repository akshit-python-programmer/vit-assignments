/* Light / dark / follow-system theme. The paper itself always stays white. */
const api = window.__vit;
const mq = matchMedia('(prefers-color-scheme: dark)');
const ORDER = ['auto', 'light', 'dark'];
const ICONS = {
  light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
};

let mode = api.store.get('theme', 'auto');
const btn = api.h('button', 'btn icon theme-btn');
btn.type = 'button';

function apply() {
  const dark = mode === 'dark' || (mode === 'auto' && mq.matches);
  if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
  btn.innerHTML = ICONS[mode];
  const label = { auto: 'Theme: follow system', light: 'Theme: light', dark: 'Theme: dark' }[mode];
  btn.title = `${label} (click to change)`;
  btn.setAttribute('aria-label', label);
  api.emit('theme-changed', { mode, dark });
}
api.setTheme = m => { mode = ORDER.includes(m) ? m : 'auto'; api.store.set('theme', mode); apply(); };
btn.addEventListener('click', () => {
  api.setTheme(ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length]);
  api.toast({ auto: 'Following your system theme', light: 'Light theme', dark: 'Dark theme — your pages stay white' }[mode]);
});
mq.addEventListener('change', () => mode === 'auto' && apply());
api.$('.export').prepend(btn);
apply();

api.registerTool({
  id: 'theme', section: 'app', icon: '🌙', title: 'Dark mode',
  desc: 'Light, dark or follow your system', keywords: 'theme night colour',
  run: () => btn.click(),
});

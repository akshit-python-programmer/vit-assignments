/* Light diagonal watermark (e.g. your register number) to discourage copy-paste submissions */
const api = window.__vit;

function render(pgW, pgH, { text, size, color, opacity, angle, tile }) {
  const k = 2, c = api.canvasOf(Math.round(pgW * k), Math.round(pgH * k)), x = c.getContext('2d');
  x.scale(k, k);
  x.globalAlpha = opacity;
  x.fillStyle = color;
  x.font = `700 ${size}px Arial, Helvetica, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const rad = -angle * Math.PI / 180;
  if (!tile) {
    x.translate(pgW / 2, pgH / 2); x.rotate(rad); x.fillText(text, 0, 0);
  } else {
    const tw = x.measureText(text).width + size * 2.5, th = size * 4;
    x.translate(pgW / 2, pgH / 2); x.rotate(rad);
    const R = Math.hypot(pgW, pgH);
    for (let yy = -R; yy < R; yy += th) for (let xx = -R; xx < R; xx += tw) x.fillText(text, xx + ((yy / th) % 2 ? tw / 2 : 0), yy);
  }
  return c;
}

async function apply(v) {
  api.removeTagged('watermark');
  const bySize = new Map();
  let n = 0;
  for (const pg of api.state.pages) {
    if (v.skipCover && api.state.items.some(i => i.tag === 'cover' && i.pageId === pg.id)) continue;
    const key = `${Math.round(pg.w)}x${Math.round(pg.h)}`;
    if (!bySize.has(key)) bySize.set(key, await api.canvasToImage(render(pg.w, pg.h, v), 'watermark.png'));
    const it = api.placeImage(bySize.get(key), pg, pg.w / 2, pg.h / 2);
    Object.assign(it, { x: 0, y: 0, w: pg.w, h: pg.h, tag: 'watermark', locked: true });
    it.el.classList.add('locked');
    api.placeItemEl(it);
    n++;
  }
  api.select(null);
  return n;
}

function openWatermark() {
  const p = api.profile();
  const f = api.form([
    { name: 'text', label: 'Watermark text', full: true, value: p.reg || 'CONFIDENTIAL' },
    { name: 'size', label: 'Size', type: 'number', min: 12, max: 160, step: 1, value: 64 },
    { name: 'angle', label: 'Angle (°)', type: 'number', min: -90, max: 90, step: 5, value: 35 },
    { name: 'color', label: 'Colour', type: 'color', value: '#98a2b3' },
    { name: 'opacity', label: 'Opacity', type: 'select', options: [['0.08', 'Very light'], ['0.14', 'Light'], ['0.22', 'Medium'], ['0.35', 'Strong']], value: '0.14' },
    { name: 'tile', label: 'Repeat across the page', type: 'checkbox', value: false },
    { name: 'skipCover', label: 'Skip the cover page', type: 'checkbox', value: true },
  ], api.store.get('watermark', {}));
  const has = api.state.items.some(i => i.tag === 'watermark');
  api.dialog({
    title: 'Watermark', body: f.el,
    actions: [
      ...(has ? [{ label: 'Remove', danger: true, onClick: () => { api.removeTagged('watermark'); api.toast('Watermark removed'); } }] : []),
      { label: 'Cancel' },
      {
        label: has ? 'Update watermark' : 'Add watermark', primary: true,
        onClick: async () => {
          const v = f.values();
          if (!v.text) { api.toast('Type some watermark text'); return false; }
          v.opacity = parseFloat(v.opacity) || 0.14; v.size = v.size || 64; v.angle = Number.isFinite(v.angle) ? v.angle : 35;
          api.store.set('watermark', { ...v, opacity: String(v.opacity) });
          const n = await apply(v);
          api.emit('items-changed', { reason: 'watermark' });
          api.toast(`Watermark added to ${n} page${n === 1 ? '' : 's'}`);
        },
      },
    ],
  });
}

api.registerTool({
  id: 'watermark', section: 'assignment', icon: '💧', title: 'Watermark',
  desc: 'Faint diagonal reg. no. on every page', keywords: 'copy protect confidential',
  needsDoc: true, run: openWatermark,
});

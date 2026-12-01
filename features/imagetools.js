/* Rotate placed images 90° — phone photos of answer sheets are always sideways */
const api = window.__vit;
const st = api.state;

/** Swap the picture behind a placed image for a processed canvas, keeping its centre. */
api.replaceImage = async (it, canvas, suffix, keepSize = false) => {
  const old = st.images.get(it.imgId);
  const base = old.name.replace(/\.[a-z0-9]+$/i, '');
  const blob = await api.toBlob(canvas, old.alpha ? 'image/png' : 'image/jpeg', 0.95);
  const [rec] = await api.addImageFiles([new File([blob], `${base} (${suffix}).${old.alpha ? 'png' : 'jpg'}`, { type: blob.type })]);
  if (!rec) return;
  const pg = api.pageById(it.pageId);
  const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
  let w = keepSize ? it.w : it.h, hgt = keepSize ? it.h : it.w;
  const k = Math.min(1, pg.w / w, pg.h / hgt);
  w *= k; hgt *= k;
  Object.assign(it, { imgId: rec.id, w, h: hgt, x: cx - w / 2, y: cy - hgt / 2 });
  it.el.querySelector('img').src = rec.url;
  api.clampItem(it, pg);
  api.placeItemEl(it);
  api.updateTrayCounts();
  api.emit('items-changed', { reason: 'image-edit' });
};

function rotated(rec, dir) {
  const c = api.canvasOf(rec.nh, rec.nw), x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2);
  x.rotate(dir * Math.PI / 2);
  x.drawImage(rec.img, -rec.nw / 2, -rec.nh / 2);
  return c;
}

async function rotate(dir) {
  const it = st.selected;
  if (!it || it.type !== 'image') return;
  await api.replaceImage(it, rotated(st.images.get(it.imgId), dir), dir > 0 ? 'rotated' : 'rotated left');
}
api.rotateSelected = rotate;

const grp = api.$('.img-only', api.els.selbar);
const sep = grp.querySelector('.sep');
for (const [dir, label, title] of [[-1, '⟲', 'Rotate left'], [1, '⟳', 'Rotate right (R)']]) {
  const b = api.h('button', 'sb'); b.type = 'button'; b.textContent = label; b.title = title; b.setAttribute('aria-label', title);
  b.addEventListener('click', () => rotate(dir));
  grp.insertBefore(b, sep);
}

document.addEventListener('keydown', e => {
  if (api.isField(document.activeElement) || st.editing || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === 'r' || e.key === 'R') && st.selected && st.selected.type === 'image') { e.preventDefault(); rotate(e.shiftKey ? -1 : 1); }
});

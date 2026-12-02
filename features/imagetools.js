/* Rotate placed images 90° and clean up photographed pages into crisp "scans" */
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

/**
 * Make a phone photo of handwriting look scanned: greyscale, stretch levels so the
 * paper goes white and the ink goes dark. mode: 'gray' | 'bw' | 'color'
 */
function cleanScan(rec, mode = 'gray') {
  const maxSide = 2600, k = Math.min(1, maxSide / Math.max(rec.nw, rec.nh));
  const W = Math.round(rec.nw * k), H = Math.round(rec.nh * k);
  const c = api.canvasOf(W, H), x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.drawImage(rec.img, 0, 0, W, H);
  const im = x.getImageData(0, 0, W, H), d = im.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) hist[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++;
  const n = W * H;
  const pct = q => { let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * q) return v; } return 255; };
  const lo = pct(0.02), hi = Math.max(lo + 30, pct(0.6) - 8);   // most of a page is paper: push it to white
  const span = hi - lo;
  for (let i = 0; i < d.length; i += 4) {
    const y = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
    let t = (y - lo) / span; t = t < 0 ? 0 : t > 1 ? 1 : t;
    t = t * t * (3 - 2 * t);                                       // gentle S-curve for contrast
    if (mode === 'bw') { const v = t > 0.55 ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; }
    else if (mode === 'color') { const g = y ? (t * 255) / y : 1; d[i] = Math.min(255, d[i] * g); d[i + 1] = Math.min(255, d[i + 1] * g); d[i + 2] = Math.min(255, d[i + 2] * g); }
    else { const v = Math.round(t * 255); d[i] = d[i + 1] = d[i + 2] = v; }
    d[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return c;
}

async function enhance(mode) {
  const it = st.selected;
  if (!it || it.type !== 'image') return;
  api.toast('Cleaning up…', 1200);
  await api.tick();
  await api.replaceImage(it, cleanScan(st.images.get(it.imgId), mode), { gray: 'scan', bw: 'b&w scan', color: 'colour scan' }[mode], true);
  api.toast('Done — paper whitened, ink darkened. Undo (Ctrl+Z) if you preferred the original.');
}
api.enhanceSelected = enhance;

const grp = api.$('.img-only', api.els.selbar);
const sep = grp.querySelector('.sep');
for (const [dir, label, title] of [[-1, '⟲', 'Rotate left'], [1, '⟳', 'Rotate right (R)']]) {
  const b = api.h('button', 'sb'); b.type = 'button'; b.textContent = label; b.title = title; b.setAttribute('aria-label', title);
  b.addEventListener('click', () => rotate(dir));
  grp.insertBefore(b, sep);
}

const scanSel = api.h('select');
scanSel.title = 'Make a photo of a page look scanned';
scanSel.setAttribute('aria-label', 'Clean scan');
scanSel.innerHTML = '<option value="">Clean scan…</option><option value="gray">Greyscale scan</option><option value="bw">Black &amp; white</option><option value="color">Keep colour</option>';
scanSel.addEventListener('change', () => { const m = scanSel.value; scanSel.value = ''; if (m) enhance(m); });
grp.insertBefore(scanSel, sep);

document.addEventListener('keydown', e => {
  if (api.isField(document.activeElement) || st.editing || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === 'r' || e.key === 'R') && st.selected && st.selected.type === 'image') { e.preventDefault(); rotate(e.shiftKey ? -1 : 1); }
});

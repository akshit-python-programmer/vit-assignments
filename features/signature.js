/* Draw your signature once, keep it in the browser, drop it on any page */
const api = window.__vit;

function trim(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width: W, height: H } = canvas;
  const d = ctx.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null;
  const pad = 6;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const out = api.canvasOf(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext('2d').drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

let savedRec = null; // tray image of the remembered signature, reused instead of duplicated

async function placeSignature(canvas, reuse = false) {
  const pg = api.currentPage();
  if (!pg) { api.toast('Open a PDF first (or start with a blank page).'); return; }
  const rec = reuse && savedRec && api.state.images.has(savedRec.id)
    ? savedRec
    : await api.canvasToImage(canvas, 'signature.png', { hidden: false });
  if (reuse) savedRec = rec;
  const f = api.focusPoint();
  const it = api.placeImage(rec, pg, f ? f.x : pg.w / 2, f ? f.y : pg.h / 2);
  const w = 150, hgt = w * rec.nh / rec.nw;
  Object.assign(it, { x: it.x + (it.w - w) / 2, y: it.y + (it.h - hgt) / 2, w, h: hgt });
  api.clampItem(it, pg); api.placeItemEl(it);
  api.emit('items-changed', { reason: 'signature' });
  api.toast('Signature placed — drag it into position, resize from the corners');
}

async function loadSaved() {
  const url = api.store.get('signature');
  if (!url) return null;
  const img = new Image(); img.src = url;
  await img.decode();
  const c = api.canvasOf(img.naturalWidth, img.naturalHeight);
  c.getContext('2d').drawImage(img, 0, 0);
  return c;
}

function openPad() {
  const wrap = api.h('div', 'sigpad');
  wrap.innerHTML = `
    <p>Sign with your mouse, finger or stylus. The background stays transparent.</p>
    <canvas width="1200" height="400" aria-label="Signature pad"></canvas>
    <div class="sig-tools">
      <label>Ink <select name="ink"><option value="#0b1f6b">Blue</option><option value="#111111">Black</option></select></label>
      <label>Pen <input name="pen" type="range" min="2" max="10" value="4"></label>
      <button type="button" class="btn" data-a="clear">Clear</button>
      <label class="fld check"><input type="checkbox" name="keep" checked> Remember on this device</label>
    </div>`;
  const cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d');
  const ink = wrap.querySelector('[name=ink]'), pen = wrap.querySelector('[name=pen]');
  ink.value = api.store.get('sig-ink', '#0b1f6b');
  let drawing = false, last = null, empty = true;
  const pt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height, p: e.pressure || 0.5 }; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = true; last = pt(e); empty = false; dot(last); });
  cv.addEventListener('pointermove', e => {
    if (!drawing) return;
    const p = pt(e);
    ctx.strokeStyle = ink.value; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = pen.value * (e.pointerType === 'pen' ? 0.6 + p.p : 1) * 1.6;
    ctx.beginPath(); ctx.moveTo(last.x, last.y);
    const mx = (last.x + p.x) / 2, my = (last.y + p.y) / 2;
    ctx.quadraticCurveTo(last.x, last.y, mx, my); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p;
  });
  const end = () => { drawing = false; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  function dot(p) { ctx.fillStyle = ink.value; ctx.beginPath(); ctx.arc(p.x, p.y, pen.value * 0.8, 0, Math.PI * 2); ctx.fill(); }
  wrap.querySelector('[data-a=clear]').addEventListener('click', () => { ctx.clearRect(0, 0, cv.width, cv.height); empty = true; });

  api.dialog({
    title: 'Signature', wide: true, body: wrap,
    actions: [
      { label: 'Cancel' },
      {
        label: 'Place signature', primary: true,
        onClick: async () => {
          if (empty) { api.toast('Sign in the box first'); return false; }
          const t = trim(cv);
          if (!t) { api.toast('Sign in the box first'); return false; }
          api.store.set('sig-ink', ink.value);
          if (wrap.querySelector('[name=keep]').checked) { api.store.set('signature', t.toDataURL('image/png')); savedRec = null; }
          await placeSignature(t);
        },
      },
    ],
  });
}

api.registerTool({
  id: 'signature', section: 'insert', icon: '✍️', title: 'Draw signature',
  desc: 'Sign once, reuse it on every DA', keywords: 'sign autograph',
  needsDoc: true, run: openPad,
});
api.registerTool({
  id: 'signature-saved', section: 'insert', icon: '🖋️', title: 'Insert saved signature',
  desc: 'Drops your remembered signature on this page', keywords: 'sign',
  needsDoc: true,
  async run() {
    const c = await loadSaved().catch(() => null);
    if (!c) { api.toast('No saved signature yet — draw one first'); openPad(); return; }
    await placeSignature(c, true);
  },
});

/* Combine PDFs: append question papers, lab manuals or other answer files */
const api = window.__vit;
const st = api.state;
const { PDFDocument } = window.PDFLib;

async function mergePdfs(files, where = 'end') {
  if (!files.length) return 0;
  const out = await PDFDocument.create();
  let baseCount = 0;
  if (st.baseBytes) {
    const base = await PDFDocument.load(st.baseBytes, { updateMetadata: false });
    const pages = await out.copyPages(base, base.getPageIndices());
    pages.forEach(p => out.addPage(p));
    baseCount = pages.length;
  }
  const added = [];
  for (const f of files) {
    let src;
    try { src = await PDFDocument.load(new Uint8Array(await f.arrayBuffer()), { updateMetadata: false }); }
    catch (err) { console.warn(err); api.toast(`Couldn’t read “${f.name}” (password-protected or damaged)`, 4000); continue; }
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach(p => { out.addPage(p); added.push(baseCount + added.length); });
  }
  if (!added.length) return 0;
  const bytes = await out.save({ useObjectStreams: true });
  const doc = await api.pdfjsLib.getDocument({ ...api.PDFJS_OPTS, data: bytes.slice() }).promise;

  // re-point existing pages at the merged document (same indices for the original pages)
  for (const pg of st.pages) {
    if (pg.src == null) continue;
    pg.pdfPage = await doc.getPage(pg.src + 1);
    pg.vp = pg.pdfPage.getViewport({ scale: 1 });
    pg.renderedScale = null;
  }
  const recs = [];
  for (const src of added) {
    const p = await doc.getPage(src + 1);
    const vp = p.getViewport({ scale: 1 });
    recs.push({ id: api.uid('p'), src, pdfPage: p, vp, w: vp.width, h: vp.height, rot: ((p.rotate % 360) + 360) % 360 });
  }
  const at = where === 'after' && st.pages.length ? st.pages.indexOf(api.currentPage()) + 1 : st.pages.length;
  st.pages.splice(at, 0, ...recs);
  const old = st.pdfjsDoc;
  st.baseBytes = bytes;
  st.pdfjsDoc = doc;
  if (old) old.destroy().catch(() => {});
  api.rebuildDOM();
  api.emit('pages-changed', { reason: 'merge' });
  recs[0].block && recs[0].block.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return recs.length;
}
api.mergePdfs = mergePdfs;

function pick() {
  return new Promise(res => {
    const inp = api.h('input'); inp.type = 'file'; inp.accept = 'application/pdf,.pdf'; inp.multiple = true;
    inp.addEventListener('change', () => res([...inp.files].filter(api.isPdfFile)));
    inp.addEventListener('cancel', () => res([]));
    inp.click();
  });
}

function openMerge() {
  const f = api.form([
    { name: 'where', label: 'Insert', type: 'select', options: [['end', 'At the end'], ['after', 'After the page I’m viewing']], value: 'end', full: true },
  ]);
  const wrap = api.h('div');
  const p = api.h('p'); p.textContent = 'Add one or more PDFs to this document — a question paper, a code printout, another part of your answer. Pages keep their original quality.';
  wrap.append(p, f.el);
  api.dialog({
    title: 'Merge PDFs', body: wrap,
    actions: [
      { label: 'Cancel' },
      {
        label: 'Choose PDFs…', primary: true,
        onClick: async () => {
          const files = await pick();
          if (!files.length) return;
          if (!st.pages.length) { await api.openPdf(files.shift()); if (!files.length) return; }
          try {
            const n = await mergePdfs(files, f.values().where);
            if (n) api.toast(`Added ${n} page${n > 1 ? 's' : ''}`);
          } catch (err) {
            console.error(err);
            api.toast('Couldn’t merge — the current PDF may be protected. Try flattening it first.', 4500);
          }
        },
      },
    ],
  });
}

api.registerTool({
  id: 'merge', section: 'pages', icon: '📎', title: 'Merge PDFs',
  desc: 'Append question papers or other PDFs', keywords: 'combine join append attach',
  run: openMerge,
});

/* Lab records & handwritten answers: turn photos into neat A4 pages in one go */
const api = window.__vit;
const st = api.state;

async function photosToPages(recs, { perPage = 1, margin = 36, caption = true, captionTpl = 'Figure {n}: {name}' }) {
  if (!recs.length) return 0;
  if (!st.pages.length) { api.startBlank(); }
  const startEmpty = st.pages.length === 1 && st.pages[0].src == null && !st.items.some(i => i.pageId === st.pages[0].id);
  const [W, H] = api.A4;
  const pagesNeeded = Math.ceil(recs.length / perPage);
  const newPages = [];
  for (let i = 0; i < pagesNeeded; i++) {
    if (i === 0 && startEmpty) { newPages.push(st.pages[0]); continue; }
    const pg = api.blankPageRecord(W, H);
    st.pages.push(pg);
    newPages.push(pg);
  }
  api.rebuildDOM();
  const capH = caption ? 22 : 0;
  const slotH = (H - margin * 2) / perPage;
  recs.forEach((rec, i) => {
    const pg = newPages[Math.floor(i / perPage)];
    const slot = i % perPage;
    const top = margin + slot * slotH;
    const boxW = W - margin * 2, boxH = slotH - capH - (perPage > 1 ? 10 : 0);
    const k = Math.min(boxW / rec.nw, boxH / rec.nh);
    const w = rec.nw * k, hgt = rec.nh * k;
    const it = api.placeImage(rec, pg, W / 2, top + boxH / 2);
    Object.assign(it, { w, h: hgt, x: (W - w) / 2, y: top + (boxH - hgt) / 2 });
    api.placeItemEl(it);
    if (caption) {
      const name = rec.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ');
      const text = captionTpl.replace(/\{n\}/g, String(i + 1)).replace(/\{name\}/g, name);
      api.placeText(pg, text, { y: it.y + hgt + 6, align: 'center', size: 10, color: '#344054', font: 'helv' });
    }
  });
  api.select(null);
  api.emit('pages-changed', { reason: 'photos' });
  api.emit('items-changed', { reason: 'photos' });
  newPages[0].block && newPages[0].block.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return newPages.length;
}
api.photosToPages = photosToPages;

function openPhotos() {
  const trayRecs = [...st.images.values()].filter(r => !r.generated);
  const f = api.form([
    { name: 'source', label: 'Photos', type: 'select', options: [['pick', 'Choose photos…'], ...(trayRecs.length ? [['tray', `All ${trayRecs.length} image(s) in the tray`]] : [])], value: trayRecs.length ? 'tray' : 'pick' },
    { name: 'perPage', label: 'Per page', type: 'select', options: [['1', 'One photo per page'], ['2', 'Two photos per page']], value: '1' },
    { name: 'sort', label: 'Order', type: 'select', options: [['name', 'By file name (IMG_001, IMG_002…)'], ['as', 'As added']], value: 'name' },
    { name: 'margin', label: 'Margin', type: 'select', options: [['18', 'Narrow'], ['36', 'Normal'], ['60', 'Wide']], value: '36' },
    { name: 'caption', label: 'Add captions', type: 'checkbox', value: true },
    { name: 'captionTpl', label: 'Caption', value: 'Figure {n}: {name}', hint: '{n} = number, {name} = file name' },
  ], api.store.get('photos', {}));
  const wrap = api.h('div');
  const p = api.h('p'); p.textContent = 'Great for lab records, handwritten answers and observation sheets. Photos are fitted to A4 pages and added at the end.';
  wrap.append(p, f.el);
  api.dialog({
    title: 'Photos → pages', body: wrap,
    actions: [
      { label: 'Cancel' },
      {
        label: 'Make pages', primary: true,
        onClick: async () => {
          const v = f.values();
          api.store.set('photos', { perPage: v.perPage, sort: v.sort, margin: v.margin, caption: v.caption, captionTpl: v.captionTpl });
          let recs = trayRecs;
          if (v.source === 'pick') {
            const files = await pickImages();
            if (!files.length) return;
            recs = await api.addImageFiles(files);
          }
          if (v.sort === 'name') recs = [...recs].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
          const n = await photosToPages(recs, { perPage: +v.perPage, margin: +v.margin, caption: v.caption, captionTpl: v.captionTpl || 'Figure {n}' });
          if (n) api.toast(`${recs.length} photo${recs.length > 1 ? 's' : ''} on ${n} new page${n > 1 ? 's' : ''}`);
        },
      },
    ],
  });
}

function pickImages() {
  return new Promise(res => {
    const inp = api.h('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
    inp.addEventListener('change', () => res([...inp.files]));
    inp.addEventListener('cancel', () => res([]));
    inp.click();
  });
}

api.registerTool({
  id: 'photos', section: 'pages', icon: '🖼️', title: 'Photos → pages',
  desc: 'Lab record / handwritten answers to A4, with captions', keywords: 'images scan camera lab record handwritten',
  run: openPhotos,
});

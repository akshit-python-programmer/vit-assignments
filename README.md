# Assignment PDF Editor for VIT

A static web app for finishing Digital Assignments, lab records and project reports fast, built around how VIT students actually submit on VTOP:

1. **Open** any assignment PDF (or start with a blank page).
2. **Drag images** from the tray onto any page. You can move them, resize them from the corners, or drag them onto another page. **Ctrl+V** pastes a screenshot straight onto the page you're looking at.
3. **Add text** anywhere: double-click a page, or use **Add text**. You can change font, size, bold, italic, underline and colour.
4. **Download.** The PDF is compressed to land *just under* the size limit (default 4 MB, the VTOP upload limit), keeping as much image quality as the limit allows.

Everything runs in the browser. Files are never uploaded anywhere.

## VIT Toolkit

Open it with the **Toolkit** button or press <kbd>K</kbd>. Tools are searchable.

**You**
- **Student profile**: name, register number (checked against the `23BCE1234` format), programme, school and campus, saved only in your browser and reused everywhere else.

**Assignment**
- **VIT cover page**: institute and school names for Vellore, Chennai, AP and Bhopal, the semester (Fall/Winter worked out from the date), DA type, course code and title, slot, faculty and date, with an optional border. Every line stays editable.
- **Name & reg. no. on every page**: a header/footer stamp from a template (`{name} | {reg}`, `{course}`, `{slot}`), skipping the cover.
- **Page numbers**: several formats and positions. They renumber themselves when pages are added, moved or deleted.
- **VTOP file name**: downloads are named like `23BCE1234_BCSE302L_DA1.pdf` from a pattern you can change.
- **Watermark**: a faint diagonal (or tiled) register number or custom text.
- **Submission checklist**: before download, flags a missing register number, empty pages, a non-VTOP file name or a limit above 4 MB, with one-click fixes.

**Pages**
- **Photos → pages**: turns phone photos of lab records or handwritten answers into A4 pages, one or two per page, with `Figure n:` captions.
- **Merge PDFs**: appends question papers or other PDFs without losing quality.
- Every page bar has **↑ / ↓** to reorder pages and **Duplicate**.

**Insert**
- **Draw signature**: a pressure-aware signature pad with a transparent background. It can be remembered and inserted again with one click.
- **Quick insert**: today's date, your details, `Q1.`, `Ans:`, `Aim:`, `Output:`, ticks, maths symbols (θ, ≤, ∑, π…) and your own saved snippets.

**Campus life**
- **Deadlines**: countdowns for DAs, lab records, CATs and FAT, with `.ics` calendar export (12 h and 2 h reminders). The Toolkit button shows a badge when something is due within 3 days.
- **GPA / CGPA calculator**: VIT's 10-point scale (S=10 … E=5, F/N=0), new CGPA from credits completed, and the GPA you need for a target CGPA.
- **Attendance planner**: shows how many classes you can miss, or must attend in a row, to stay above 75%.

**App**
- **Dark mode** (light / dark / follow system); the pages themselves stay white.
- **Keyboard shortcuts**: press <kbd>?</kbd> for the full list.
- **Install as an app**: it works offline through a service worker.
- **Clear saved work**: removes the autosaved copy, which is useful on shared lab computers.

## Editing extras

- **Undo / redo** (<kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>) for items, text, moves, styling, and page inserts, deletes and reorders.
- **Autosave**: the open PDF, everything placed on it and the image tray are kept in IndexedDB, and you are offered a restore after closing the tab.
- **Image tools** in the selection bar: rotate 90° (<kbd>R</kbd>), and **Clean scan**, which whitens the paper and darkens the ink on photographed pages (greyscale, black & white or colour). Cleaner images also compress better.
- **Align…**: snap to margins, centre on the page, bring to front or send to back (<kbd>Alt</kbd>+<kbd>H</kbd>/<kbd>V</kbd>/<kbd>L</kbd>/<kbd>R</kbd>/<kbd>T</kbd>/<kbd>B</kbd>).
- **Page navigator**: a `3 / 12` jump box, plus <kbd>PageUp</kbd>/<kbd>PageDown</kbd>, <kbd>Home</kbd>/<kbd>End</kbd> and <kbd>G</kbd>.

## Code layout

- `app.js`: the editor core (rendering, items, export and size targeting). It emits `items-changed` / `pages-changed` events and exposes `window.__vit`.
- `toolkit.js`: the drawer, plus dialog, form and storage helpers that feature modules build on (`api.registerTool`, `api.dialog`, `api.form`, `api.store`).
- `features/*.js`: one module per feature, loaded in order from `index.html`.
- `sw.js` + `manifest.webmanifest`: offline support and install. Bump `VERSION` in `sw.js` when you ship changes, and add new feature files to its `SHELL` list.

## How the size targeting works

- The limit is read as decimal MB (4 MB = 4,000,000 bytes), and the hard cap includes a 1.25% safety margin (3.95 MB for a 4 MB limit). That keeps the file under the limit whether a site counts 1 MB as 1,000,000 or 1,048,576 bytes.
- **Normal mode:** the original pages are kept as they are (sharp, selectable text). Only the images you added are re-encoded. A search over resolution (DPI) and JPEG quality picks the highest quality that still fits, aiming for 95–100% of the cap. If everything already fits at full quality, nothing is compressed.
- **Fallback:** if the original PDF is already too big on its own (for example a scanned PDF), every page is flattened to an image and the same search runs on the page images. Typed text stays as real text.
- Transparent PNGs (such as signatures) stay PNG so their transparency is kept. Text with symbols the built-in PDF fonts can't encode (₹, θ, ≤, Hindi, emoji…) is embedded as a crisp 300 DPI image.

## Hosting

It's plain static files with no build step, so it can be served from GitHub Pages
(Settings → Pages → Deploy from branch → `main` / root).

Bundled libraries: [pdf.js](https://github.com/mozilla/pdf.js) 4.10.38 (Apache-2.0) and [pdf-lib](https://github.com/Hopding/pdf-lib) 1.17.1 (MIT). Their licenses are in `vendor/`.

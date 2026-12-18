// Images to PDF: photos and scans in, one PDF out, one picture per page.
import { html, escape, button, sortable, move, plural, busy, safeName, segmented, toast, icons } from "../ui.js";
import { PDFDocument } from "../pdf.js";
import { savePdf } from "../platform.js";
import { emptyState, workArea, offerSave, reportError } from "./common.js";

const SIZES = { fit: null, a4: [595.28, 841.89], letter: [612, 792] };
const MARGINS = { none: 0, small: 18, large: 42 };

/** The orientation a JPEG's EXIF data asks for (1 = upright), read straight from its bytes. */
export function jpegOrientation(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return 1;
  let o = 2;
  while (o + 4 < v.byteLength) {
    const marker = v.getUint16(o);
    const length = v.getUint16(o + 2);
    if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) { // "Exif"
      const tiff = o + 10;
      const little = v.getUint16(tiff) === 0x4949;
      const first = tiff + v.getUint32(tiff + 4, little);
      const count = v.getUint16(first, little);
      for (let i = 0; i < count; i++) {
        const entry = first + 2 + i * 12;
        if (entry + 10 > v.byteLength) break;
        if (v.getUint16(entry, little) === 0x0112) return v.getUint16(entry + 8, little);
      }
      return 1;
    }
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
    o += 2 + length;
  }
  return 1;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("unreadable"));
    img.src = url;
  });
}

/** Bytes pdf-lib can embed, upright: the original when possible, otherwise redrawn. */
async function embeddable(item) {
  const ext = item.source.extension;
  const bytes = await item.source.bytes();
  if ((ext === "jpg" || ext === "jpeg") && jpegOrientation(bytes) === 1) return { kind: "jpg", bytes };
  if (ext === "png") return { kind: "png", bytes };
  // Turned photos, HEIC, WebP, GIF and BMP: draw them (browsers apply the EXIF rotation) and save as JPEG or PNG.
  const c = document.createElement("canvas");
  c.width = item.width;
  c.height = item.height;
  const ctx = c.getContext("2d");
  const photo = ext === "jpg" || ext === "jpeg" || ext === "heic" || ext === "heif";
  if (photo) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(item.img, 0, 0, c.width, c.height);
  const type = photo ? "image/jpeg" : "image/png";
  const blob = await new Promise((r) => c.toBlob(r, type, 0.92));
  return { kind: photo ? "jpg" : "png", bytes: new Uint8Array(await blob.arrayBuffer()) };
}

export default {
  id: "images-to-pdf",
  icon: "imagesToPdf",
  name: "Images to PDF",
  color: "#E93D82",
  description: "Turn photos and scans into a single PDF.",
  kind: "image",
  multiple: true,

  mount({ view, tool, choose }) {
    const items = []; // { source, name, url, img, width, height }
    let size = "a4";
    let margin = "small";

    async function add(sources) {
      if (!sources.length) return;
      await busy("Opening pictures…", async (say) => {
        for (const [i, source] of sources.entries()) {
          say(`Opening ${i + 1} of ${sources.length}…`);
          try {
            const url = URL.createObjectURL(new Blob([await source.bytes()]));
            const img = await loadImage(url);
            items.push({ source, name: source.name, url, img, width: img.naturalWidth, height: img.naturalHeight });
          } catch {
            toast(`“${source.name}” couldn’t be opened as a picture.`, { error: true });
          }
        }
      });
      render();
    }

    async function create() {
      try {
        const bytes = await busy("Creating PDF…", async (say) => {
          const doc = await PDFDocument.create();
          for (const [i, item] of items.entries()) {
            say(`Adding picture ${i + 1} of ${items.length}…`);
            const data = await embeddable(item);
            const image = data.kind === "jpg" ? await doc.embedJpg(data.bytes) : await doc.embedPng(data.bytes);
            const m = MARGINS[margin];
            let pw, ph;
            if (SIZES[size]) {
              [pw, ph] = SIZES[size];
              if (item.width > item.height) [pw, ph] = [ph, pw]; // landscape pictures get landscape pages
            } else {
              // Same size as the picture, at 96 pixels per inch.
              pw = item.width * 0.75 + 2 * m;
              ph = item.height * 0.75 + 2 * m;
            }
            const k = Math.min((pw - 2 * m) / item.width, (ph - 2 * m) / item.height);
            const w = item.width * k, h = item.height * k;
            const page = doc.addPage([pw, ph]);
            page.drawImage(image, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
          }
          doc.setProducer("Sheaf");
          doc.setCreator("Sheaf");
          return doc.save();
        });
        const name = items.length === 1 ? `${safeName(items[0].source.baseName)}.pdf` : "Pictures.pdf";
        await offerSave(savePdf, bytes, name);
      } catch (error) {
        reportError(error, "Couldn’t create the PDF");
      }
    }

    function render() {
      if (!items.length) {
        view.replaceChildren(emptyState(tool, choose, {
          title: "Images to PDF",
          text: "Add photos or scans (JPG, PNG, HEIC and more). Each picture becomes a page, in the order you choose.",
          buttonLabel: "Choose Pictures",
        }));
        return;
      }
      const { root, body, bar } = workArea();
      const head = html`<div class="work-head"></div>`;
      const sizeGroup = html`<span class="group"><span class="field">Page size</span></span>`;
      sizeGroup.append(segmented([["a4", "A4"], ["letter", "Letter"], ["fit", "Same as picture"]], size, (v) => { size = v; }));
      const marginGroup = html`<span class="group"><span class="field">Margin</span></span>`;
      marginGroup.append(segmented([["none", "None"], ["small", "Small"], ["large", "Large"]], margin, (v) => { margin = v; }));
      head.append(sizeGroup, marginGroup);
      body.append(head);
      const grid = html`<div class="grid"></div>`;
      items.forEach((item, i) => {
        const el = html`<div class="item" data-index="${i}">
          <span class="badge">${i + 1}</span>
          <button type="button" class="remove" title="Remove" aria-label="Remove ${escape(item.name)}">${icons.x}</button>
          <div class="thumb"><img src="${item.url}" alt="" draggable="false"></div>
          <div class="name" title="${escape(item.name)}">${escape(item.name)}</div>
          <div class="meta">${item.width} × ${item.height}</div>
        </div>`;
        el.querySelector(".remove").onclick = () => { URL.revokeObjectURL(item.url); items.splice(i, 1); render(); };
        grid.append(el);
      });
      body.append(grid);
      sortable(grid, (from, to) => { move(items, from, to); render(); });

      bar.append(
        button("Add Pictures", { icon: "plus", onClick: choose }),
        html`<span class="summary">${plural(items.length, "picture")}, one per page${items.length > 1 ? " · drag to reorder" : ""}</span>`,
        html`<span class="spacer"></span>`,
        button("Create PDF", { primary: true, big: true, onClick: create }),
      );
      view.replaceChildren(root);
    }

    render();
    return { add, choose, dispose: () => items.forEach((i) => URL.revokeObjectURL(i.url)) };
  },
};

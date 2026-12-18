// Page Numbers: add a number to every page, where and how you like.
import { html, escape, button, busy, safeName } from "../ui.js";
import { renderPage, PDFDocument, StandardFonts, degrees, rgb } from "../pdf.js";
import { savePdf } from "../platform.js";
import { emptyState, workArea, loadPdf, offerSave, reportError } from "./common.js";

const POSITIONS = [
  ["top-left", "Top left"], ["top-center", "Top center"], ["top-right", "Top right"],
  ["bottom-left", "Bottom left"], ["bottom-center", "Bottom center"], ["bottom-right", "Bottom right"],
];
const FORMATS = [["n", "1"], ["page-n", "Page 1"], ["n-of", "1 of 12"], ["page-n-of", "Page 1 of 12"]];
const SIZES = [[9, "Small"], [11, "Medium"], [14, "Large"]];
const MARGIN = 28; // points from the edge, about 1 cm

export function label(format, n, total) {
  return { "n": `${n}`, "page-n": `Page ${n}`, "n-of": `${n} of ${total}`, "page-n-of": `Page ${n} of ${total}` }[format];
}

/** Where the number goes on a page that's `w` × `h` as shown: the left end of its baseline, measured from the top-left. */
export function anchor(position, w, h, textWidth, size) {
  const [v, hpos] = position.split("-");
  const x = hpos === "left" ? MARGIN : hpos === "right" ? w - MARGIN - textWidth : (w - textWidth) / 2;
  const y = v === "top" ? MARGIN + size * 0.75 : h - MARGIN;
  return [x, y];
}

export default {
  id: "page-numbers",
  icon: "pageNumbers",
  name: "Page Numbers",
  color: "#687076",
  description: "Add page numbers, where and how you like.",
  kind: "pdf",
  multiple: false,

  mount({ view, tool, choose }) {
    let pdf = null;
    const opts = { position: "bottom-center", format: "n", start: 1, size: 11, skipFirst: false };
    let renderToken = 0;

    async function add(sources) {
      if (!sources.length) return;
      const loaded = await loadPdf(sources[0]);
      if (!loaded) return;
      pdf?.doc.loadingTask.destroy();
      pdf = loaded;
      render();
    }

    const numbered = () => pdf.doc.numPages - (opts.skipFirst ? 1 : 0);
    const lastNumber = () => opts.start + numbered() - 1;

    async function save() {
      try {
        const bytes = await busy("Numbering pages…", async (say) => {
          const doc = await PDFDocument.load(pdf.bytes);
          const font = await doc.embedFont(StandardFonts.Helvetica);
          const pages = doc.getPages();
          for (let i = 0; i < pages.length; i++) {
            if (opts.skipFirst && i === 0) continue;
            if (i % 20 === 0) say(`Numbering page ${i + 1} of ${pages.length}…`);
            const n = opts.start + i - (opts.skipFirst ? 1 : 0);
            const text = label(opts.format, n, lastNumber());
            const view = (await pdf.doc.getPage(i + 1)).getViewport({ scale: 1 });
            const width = font.widthOfTextAtSize(text, opts.size);
            const [u, v] = anchor(opts.position, view.width, view.height, width, opts.size);
            const [x, y] = view.convertToPdfPoint(u, v);
            const rot = ((pages[i].getRotation().angle % 360) + 360) % 360;
            pages[i].drawText(text, { x, y, size: opts.size, font, color: rgb(0.15, 0.15, 0.15), rotate: degrees(rot) });
          }
          doc.setProducer("Sheaf");
          return doc.save();
        });
        await offerSave(savePdf, bytes, `${safeName(pdf.file.baseName)} (numbered).pdf`);
      } catch (error) {
        reportError(error, "Couldn’t number the pages");
      }
    }

    async function render() {
      if (!pdf) {
        view.replaceChildren(emptyState(tool, choose, {
          title: "Page Numbers",
          text: "Choose a PDF, pick where the numbers go and how they look, and save a numbered copy.",
          buttonLabel: "Choose PDF",
        }));
        return;
      }
      const token = ++renderToken;
      const { root, body, bar } = workArea();
      const previewPage = opts.skipFirst && pdf.doc.numPages > 1 ? 2 : 1;
      const layout = html`<div class="sign-layout"><div class="preview"></div><div class="side-panel"></div></div>`;
      const [preview, panel] = layout.children;

      panel.append(html`<h3>Position</h3>`);
      const picker = html`<div class="positions" role="radiogroup" aria-label="Position"></div>`;
      for (const [value, name] of POSITIONS) {
        const b = html`<button type="button" role="radio" title="${name}" aria-label="${name}" aria-checked="${opts.position === value}" class="${opts.position === value ? "on" : ""}"></button>`;
        b.onclick = () => { opts.position = value; render(); };
        picker.append(b);
      }
      panel.append(picker);

      const select = (options, value, onChange, labelText) => {
        const s = html`<select class="input" aria-label="${labelText}"></select>`;
        for (const [v, name] of options) s.append(Object.assign(document.createElement("option"), { value: v, textContent: name, selected: String(v) === String(value) }));
        s.onchange = () => onChange(s.value);
        return s;
      };
      panel.append(html`<h3>Format</h3>`, select(FORMATS, opts.format, (v) => { opts.format = v; render(); }, "Format"));
      panel.append(html`<h3>Size</h3>`, select(SIZES, opts.size, (v) => { opts.size = +v; render(); }, "Size"));
      const start = html`<input class="input" type="number" min="0" max="99999" aria-label="Start at" style="width:100%">`;
      start.value = opts.start;
      start.onchange = () => { opts.start = Math.max(0, Math.min(99999, parseInt(start.value, 10) || 1)); render(); };
      panel.append(html`<h3>Start at</h3>`, start);
      const skip = html`<label class="check"><input type="checkbox"> Skip the first page (cover)</label>`;
      skip.querySelector("input").checked = opts.skipFirst;
      skip.querySelector("input").onchange = (e) => { opts.skipFirst = e.target.checked; render(); };
      panel.append(skip);

      const stage = html`<div class="page-stage"></div>`;
      preview.append(stage, html`<div class="pager"><span>Preview of page ${previewPage} of ${pdf.doc.numPages}</span></div>`);
      body.append(layout);

      bar.append(
        button("Choose Another", { icon: "folder", onClick: choose }),
        html`<span class="summary">Numbers ${numbered()} of ${pdf.doc.numPages} pages, ${escape(label(opts.format, opts.start, lastNumber()))} to ${escape(label(opts.format, lastNumber(), lastNumber()))}</span>`,
        html`<span class="spacer"></span>`,
        button("Add Page Numbers", { primary: true, big: true, onClick: save }),
      );
      view.replaceChildren(root);

      // The whole page fits in the window, so the number is always in sight.
      const page = await pdf.doc.getPage(previewPage);
      const vp = page.getViewport({ scale: 1 });
      const tallest = view.clientHeight - 44 - bar.offsetHeight - 40;
      const width = Math.max(220, Math.min(560, view.clientWidth - 250 - 24 - 48, tallest * (vp.width / vp.height)));
      const canvas = await renderPage(pdf.doc, previewPage, width);
      if (token !== renderToken) return;
      const k = parseFloat(canvas.style.width) / vp.width;
      stage.append(canvas);
      // Show the number where it will go, the same size as it will be.
      const n = opts.start + (previewPage - 1) - (opts.skipFirst ? 1 : 0);
      const text = label(opts.format, n, lastNumber());
      const probe = html`<span style="position:absolute;font:${opts.size * k}px Helvetica, Arial, sans-serif;color:#262626;white-space:nowrap;line-height:1"></span>`;
      probe.textContent = text;
      stage.append(probe);
      const tw = probe.getBoundingClientRect().width / k;
      const [u, v] = anchor(opts.position, vp.width, vp.height, tw, opts.size);
      Object.assign(probe.style, { left: `${u * k}px`, top: `${(v - opts.size * 0.8) * k}px` });
      probe.style.outline = "2px solid color-mix(in srgb, var(--brand) 60%, transparent)";
      probe.style.outlineOffset = "3px";
      probe.style.borderRadius = "2px";
    }

    render();
    return { add, choose, dispose: () => pdf?.doc.loadingTask.destroy() };
  },
};

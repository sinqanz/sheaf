// Split PDF: one PDF out into several, page by page or by ranges.
import { html, escape, button, segmented, plural, busy, safeName, toast } from "../ui.js";
import { lazyThumbnails, parseRanges, PDFDocument } from "../pdf.js";
import { saveMany } from "../platform.js";
import { emptyState, workArea, loadPdf, reportError } from "./common.js";

// Colours that tell the output files apart in the previews.
const COLORS = ["#3E63DD", "#E5484D", "#12A594", "#8E4EC6", "#E93D82", "#0090FF", "#687076", "#46A758"];

export default {
  id: "split",
  icon: "split",
  name: "Split PDF",
  color: "#3E63DD",
  description: "Turn one PDF into several, page by page or by ranges.",
  kind: "pdf",
  multiple: false,

  mount({ view, tool, choose }) {
    let pdf = null;
    let mode = "each";
    let rangeText = "";
    let observer = null;
    const canvases = new Map(); // page number → its thumbnail

    async function add(sources) {
      if (!sources.length) return;
      const loaded = await loadPdf(sources[0]);
      if (!loaded) return;
      pdf?.doc.loadingTask.destroy();
      pdf = loaded;
      canvases.clear();
      const n = pdf.doc.numPages;
      rangeText = n > 1 ? `1-${Math.ceil(n / 2)}, ${Math.ceil(n / 2) + 1}-${n}` : "1";
      render();
    }

    /** The output files: lists of page numbers. Throws with a friendly message if the ranges are wrong. */
    function groups() {
      const n = pdf.doc.numPages;
      if (mode === "each") return Array.from({ length: n }, (_, i) => [i + 1]);
      return parseRanges(rangeText, n).map(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
    }

    async function split() {
      let parts;
      try { parts = groups(); } catch (error) { toast(error.message, { error: true }); return; }
      const base = safeName(pdf.file.baseName);
      try {
        const src = await PDFDocument.load(pdf.bytes);
        const result = await busy("Splitting…", (say) => saveMany(async function* () {
          for (const pages of parts) {
            const out = await PDFDocument.create();
            const copied = await out.copyPages(src, pages.map((p) => p - 1));
            copied.forEach((p) => out.addPage(p));
            out.setProducer("Sheaf");
            out.setCreator("Sheaf");
            const label = pages.length === 1 ? `page ${pages[0]}` : `pages ${pages[0]}-${pages[pages.length - 1]}`;
            yield { name: `${base} - ${label}.pdf`, bytes: await out.save(), type: "application/pdf" };
          }
        }, (i) => say(`Saving ${i} of ${parts.length}…`)));
        if (result) toast(`Saved ${plural(result.paths.length, "file")}`, { path: result.paths[0] });
      } catch (error) {
        reportError(error, "Couldn’t split the PDF");
      }
    }

    function render() {
      observer?.disconnect();
      if (!pdf) {
        view.replaceChildren(emptyState(tool, choose, {
          title: "Split PDF",
          text: "Choose a PDF, then save each page on its own or pick the ranges you want.",
          buttonLabel: "Choose PDF",
        }));
        return;
      }
      const { root, body, bar } = workArea();
      const n = pdf.doc.numPages;
      let parts = null, problem = null;
      try { parts = groups(); } catch (error) { problem = error.message; }
      const fileOf = new Map();
      (parts || []).forEach((pages, i) => pages.forEach((p) => { if (!fileOf.has(p)) fileOf.set(p, i); }));

      const head = html`<div class="options" style="margin-bottom:18px"></div>`;
      head.append(
        html`<strong title="${escape(pdf.file.name)}" style="max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escape(pdf.file.name)}</strong>`,
        html`<span class="note">${plural(n, "page")}</span>`,
        button("Choose Another", { onClick: choose }),
      );
      body.append(head);

      const grid = html`<div class="grid small"></div>`;
      for (let p = 1; p <= n; p++) {
        const f = fileOf.get(p);
        const item = html`<div class="item" data-index="${p - 1}">
          <div class="thumb"><div class="placeholder"></div></div>
          <div class="name">Page ${p}</div>
        </div>`;
        if (canvases.has(p)) item.querySelector(".thumb").replaceChildren(canvases.get(p));
        if (f !== undefined && mode === "ranges") {
          item.append(html`<span class="tag" style="background:${COLORS[f % COLORS.length]}">File ${f + 1}</span>`);
        } else if (mode === "ranges") {
          item.style.opacity = "0.45";
        }
        grid.append(item);
      }
      body.append(grid);

      const modeSwitch = segmented([["each", "Every page"], ["ranges", "Custom ranges"]], mode, (v) => { mode = v; render(); });
      bar.append(modeSwitch);
      if (mode === "ranges") {
        const input = html`<input class="input" style="width:220px" spellcheck="false" aria-label="Page ranges" placeholder="1-3, 4, 5-8">`;
        input.value = rangeText;
        if (problem) input.classList.add("invalid");
        let timer;
        input.oninput = () => {
          rangeText = input.value;
          clearTimeout(timer);
          timer = setTimeout(() => {
            const pos = input.selectionStart;
            render();
            const again = view.querySelector('input[aria-label="Page ranges"]');
            again.focus();
            again.setSelectionRange(pos, pos);
          }, 350);
        };
        bar.append(input);
      }
      bar.append(html`<span class="summary">${problem ? `<span class="error-text">${escape(problem)}</span>` : `Makes ${plural(parts.length, "file")}`}</span>`);
      bar.append(html`<span class="spacer"></span>`);
      const go = button("Split PDF", { primary: true, big: true, onClick: split });
      go.disabled = Boolean(problem);
      bar.append(go);
      view.replaceChildren(root);
      observer = lazyThumbnails(grid, {
        width: 120,
        docOf: () => pdf.doc,
        pageOf: (el) => +el.dataset.index + 1,
        onRendered: (el, canvas) => canvases.set(+el.dataset.index + 1, canvas),
      });
    }

    render();
    return { add, choose, dispose: () => { observer?.disconnect(); pdf?.doc.loadingTask.destroy(); } };
  },
};

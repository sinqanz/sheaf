// PDF to Images: every page (or the ones you pick) saved as a PNG or JPG picture.
import { html, escape, button, plural, busy, safeName, segmented, toast } from "../ui.js";
import { lazyThumbnails, renderForExport } from "../pdf.js";
import { saveMany } from "../platform.js";
import { emptyState, workArea, loadPdf, reportError } from "./common.js";

export default {
  id: "pdf-to-images",
  icon: "pdfToImages",
  name: "PDF to Images",
  color: "#0090FF",
  description: "Save every page as a PNG or JPG picture.",
  kind: "pdf",
  multiple: false,

  mount({ view, tool, choose }) {
    let pdf = null;
    let format = "png";
    let dpi = 150;
    let selected = new Set(); // page numbers; none selected means all pages
    let observer = null;
    const canvases = new Map(); // page number → its thumbnail

    async function add(sources) {
      if (!sources.length) return;
      const loaded = await loadPdf(sources[0]);
      if (!loaded) return;
      pdf?.doc.loadingTask.destroy();
      pdf = loaded;
      selected = new Set();
      canvases.clear();
      render();
    }

    async function exportPages() {
      const n = pdf.doc.numPages;
      const list = selected.size ? [...selected].sort((a, b) => a - b) : Array.from({ length: n }, (_, i) => i + 1);
      const base = safeName(pdf.file.baseName);
      const type = format === "png" ? "image/png" : "image/jpeg";
      try {
        const result = await busy("Saving pictures…", (say) => saveMany(async function* () {
          for (const [i, p] of list.entries()) {
            say(`Drawing page ${i + 1} of ${list.length}…`);
            const canvas = await renderForExport(pdf.doc, p, dpi);
            const blob = await new Promise((r) => canvas.toBlob(r, type, 0.92));
            canvas.width = canvas.height = 0; // let go of the memory right away
            yield { name: `${base} - page ${p}.${format}`, bytes: new Uint8Array(await blob.arrayBuffer()), type };
          }
        }));
        if (result) toast(`Saved ${plural(result.paths.length, "picture")}`, { path: result.paths[0] });
      } catch (error) {
        reportError(error, "Couldn’t save the pictures");
      }
    }

    function render() {
      observer?.disconnect();
      if (!pdf) {
        view.replaceChildren(emptyState(tool, choose, {
          title: "PDF to Images",
          text: "Choose a PDF to save its pages as pictures. Click pages to pick only some of them.",
          buttonLabel: "Choose PDF",
        }));
        return;
      }
      const scroll = view.scrollTop;
      const { root, body, bar } = workArea();
      const n = pdf.doc.numPages;
      const head = html`<div class="work-head"></div>`;
      const formatGroup = html`<span class="group"><span class="field">Format</span></span>`;
      formatGroup.append(segmented([["png", "PNG"], ["jpg", "JPG"]], format, (v) => { format = v; }));
      const qualityGroup = html`<span class="group"><span class="field">Quality</span></span>`;
      qualityGroup.append(segmented([[150, "Standard"], [300, "High"]], dpi, (v) => { dpi = v; }));
      head.append(
        html`<span class="file-name" title="${escape(pdf.file.name)}">${escape(pdf.file.name)}</span>`,
        formatGroup, qualityGroup,
      );
      body.append(head);
      const grid = html`<div class="grid small"></div>`;
      for (let p = 1; p <= n; p++) {
        const item = html`<div class="item ${selected.has(p) ? "selected" : ""}" data-index="${p - 1}">
          <div class="thumb"><div class="placeholder"></div></div>
          <div class="name">Page ${p}</div>
        </div>`;
        item.onclick = () => { selected.has(p) ? selected.delete(p) : selected.add(p); render(); };
        if (canvases.has(p)) item.querySelector(".thumb").replaceChildren(canvases.get(p));
        grid.append(item);
      }
      body.append(grid);
      const count = selected.size || n;
      bar.append(button("Choose Another", { icon: "folder", onClick: choose }));
      if (selected.size) bar.append(button("Select None", { onClick: () => { selected = new Set(); render(); } }));
      bar.append(
        html`<span class="summary">${selected.size ? `${plural(count, "page")} selected` : `All ${plural(n, "page")} · click pages to pick only some`}</span>`,
        html`<span class="spacer"></span>`,
        button(`Save ${plural(count, "Picture")}`, { primary: true, big: true, onClick: exportPages }),
      );
      view.replaceChildren(root);
      view.scrollTop = scroll;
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

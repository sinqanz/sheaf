// Merge PDFs: several PDFs in, one PDF out, in the order you choose.
import { html, escape, button, sortable, move, plural, busy, icons } from "../ui.js";
import { openForView, openForEdit, explain, lazyThumbnails, PDFDocument } from "../pdf.js";
import { savePdf } from "../platform.js";
import { emptyState, workArea, offerSave, reportError } from "./common.js";
import { toast } from "../ui.js";

export default {
  id: "merge",
  icon: "merge",
  name: "Merge PDFs",
  color: "#E5484D",
  description: "Combine several PDFs into one, in the order you want.",
  kind: "pdf",
  multiple: true,

  mount({ view, tool, choose }) {
    const files = []; // { name, bytes, doc, pages, canvas }
    let observer = null;

    async function add(sources) {
      if (!sources.length) return;
      await busy("Opening…", async (say) => {
        for (const [i, source] of sources.entries()) {
          say(sources.length > 1 ? `Opening ${i + 1} of ${sources.length}…` : `Opening “${source.name}”…`);
          try {
            const bytes = await source.bytes();
            await openForEdit(bytes);
            const doc = await openForView(bytes);
            files.push({ name: source.name, bytes, doc, pages: doc.numPages });
          } catch (error) {
            toast(explain(error, source.name), { error: true });
          }
        }
      });
      render();
    }

    async function mergeAll() {
      try {
        const out = await busy("Merging…", async (say) => {
          const merged = await PDFDocument.create();
          for (const [i, f] of files.entries()) {
            say(`Merging ${i + 1} of ${files.length}…`);
            const src = await PDFDocument.load(f.bytes);
            const pages = await merged.copyPages(src, src.getPageIndices());
            pages.forEach((p) => merged.addPage(p));
          }
          merged.setProducer("Sheaf");
          merged.setCreator("Sheaf");
          return merged.save();
        });
        await offerSave(savePdf, out, "Merged.pdf");
      } catch (error) {
        reportError(error, "Couldn’t merge the PDFs");
      }
    }

    function render() {
      observer?.disconnect();
      if (!files.length) {
        view.replaceChildren(emptyState(tool, choose, {
          title: "Merge PDFs",
          text: "Add two or more PDFs. Drag them into the order you want, then merge them into one file.",
          buttonLabel: "Choose PDFs",
        }));
        return;
      }
      const { root, body, bar } = workArea();
      const grid = html`<div class="grid"></div>`;
      files.forEach((f, i) => {
        const item = html`<div class="item" data-index="${i}">
          <span class="badge">${i + 1}</span>
          <button type="button" class="remove" title="Remove" aria-label="Remove ${escape(f.name)}">${icons.x}</button>
          <div class="thumb"><div class="placeholder"></div></div>
          <div class="name" title="${escape(f.name)}">${escape(f.name)}</div>
          <div class="meta">${plural(f.pages, "page")}</div>
        </div>`;
        item.querySelector(".remove").onclick = () => { files.splice(i, 1); render(); };
        if (f.canvas) item.querySelector(".thumb").replaceChildren(f.canvas);
        grid.append(item);
      });
      body.append(grid);
      sortable(grid, (from, to) => { move(files, from, to); render(); });

      const total = files.reduce((n, f) => n + f.pages, 0);
      bar.append(
        button("Add PDFs", { icon: "plus", onClick: choose }),
        html`<span class="summary">${plural(files.length, "file")} · ${plural(total, "page")}${files.length > 1 ? " · drag to reorder" : ""}</span>`,
        html`<span class="spacer"></span>`,
      );
      const go = button("Merge PDFs", { primary: true, big: true, onClick: mergeAll });
      go.disabled = files.length < 2;
      if (files.length < 2) go.title = "Add at least two PDFs";
      bar.append(go);
      view.replaceChildren(root);
      observer = lazyThumbnails(grid, {
        docOf: (el) => files[+el.dataset.index].doc,
        pageOf: () => 1,
        onRendered: (el, canvas) => { const f = files[+el.dataset.index]; if (f) f.canvas = canvas; },
      });
    }

    render();
    return {
      add,
      choose,
      dispose: () => { observer?.disconnect(); files.forEach((f) => f.doc.loadingTask.destroy()); },
    };
  },
};

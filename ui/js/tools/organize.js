// Organize Pages: reorder, rotate, delete and extract the pages of a PDF.
import { html, escape, button, sortable, move, plural, busy, safeName, icons, toast } from "../ui.js";
import { lazyThumbnails, turn, PDFDocument, degrees } from "../pdf.js";
import { savePdf } from "../platform.js";
import { emptyState, workArea, loadPdf, offerSave, reportError } from "./common.js";

export default {
  id: "organize",
  icon: "organize",
  name: "Organize Pages",
  color: "#12A594",
  description: "Reorder, rotate, delete or extract the pages of a PDF.",
  kind: "pdf",
  multiple: false,

  mount({ view, tool, choose }) {
    let pdf = null;
    let pages = []; // { n: page number in the original, rotation: extra degrees }
    let selected = new Set(); // page objects
    let anchor = null; // the last page clicked, for shift-click
    const history = [];
    const canvases = new Map(); // original page number → its thumbnail
    let observer = null;

    async function add(sources) {
      if (!sources.length) return;
      const loaded = await loadPdf(sources[0]);
      if (!loaded) return;
      pdf?.doc.loadingTask.destroy();
      pdf = loaded;
      pages = Array.from({ length: pdf.doc.numPages }, (_, i) => ({ n: i + 1, rotation: 0 }));
      selected = new Set();
      history.length = 0;
      canvases.clear();
      render();
    }

    /** Remembers the current pages before a change, for Undo. */
    function remember() {
      history.push(pages.map((p) => p));
      if (history.length > 100) history.shift();
    }

    function undo() {
      if (!history.length) return;
      pages = history.pop();
      selected = new Set([...selected].filter((p) => pages.includes(p)));
      render();
    }

    function rotate(list, by) {
      if (!list.length) return;
      remember();
      for (const p of list) {
        const i = pages.indexOf(p);
        pages[i] = { n: p.n, rotation: (p.rotation + by + 360) % 360 };
        if (selected.delete(p)) selected.add(pages[i]);
      }
      render();
    }

    function remove(list) {
      if (!list.length) return;
      if (list.length >= pages.length) {
        toast("A PDF needs at least one page. Keep at least one.", { error: true });
        return;
      }
      remember();
      pages = pages.filter((p) => !list.includes(p));
      list.forEach((p) => selected.delete(p));
      render();
    }

    async function build(list) {
      const src = await PDFDocument.load(pdf.bytes);
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, list.map((p) => p.n - 1));
      copied.forEach((page, i) => {
        const extra = list[i].rotation;
        if (extra) page.setRotation(degrees((page.getRotation().angle + extra) % 360));
        out.addPage(page);
      });
      out.setProducer("Sheaf");
      out.setCreator("Sheaf");
      return out.save();
    }

    async function save(onlySelected) {
      const list = onlySelected ? pages.filter((p) => selected.has(p)) : pages;
      try {
        const bytes = await busy("Saving…", () => build(list));
        const base = safeName(pdf.file.baseName);
        await offerSave(savePdf, bytes, onlySelected ? `${base} (extract).pdf` : `${base} (organized).pdf`);
      } catch (error) {
        reportError(error, "Couldn’t save the PDF");
      }
    }

    function click(page, e, mod) {
      if (e.shiftKey && anchor && pages.includes(anchor)) {
        const [a, b] = [pages.indexOf(anchor), pages.indexOf(page)].sort((x, y) => x - y);
        if (!mod) selected.clear();
        pages.slice(a, b + 1).forEach((p) => selected.add(p));
      } else if (mod) {
        selected.has(page) ? selected.delete(page) : selected.add(page);
        anchor = page;
      } else {
        const only = selected.size === 1 && selected.has(page);
        selected.clear();
        if (!only) selected.add(page);
        anchor = page;
      }
      render();
    }

    function render() {
      observer?.disconnect();
      if (!pdf) {
        view.replaceChildren(emptyState(tool, choose, {
          title: "Organize Pages",
          text: "Choose a PDF to see all its pages. Drag them into a new order, rotate them, or delete the ones you don’t need.",
          buttonLabel: "Choose PDF",
        }));
        return;
      }
      const scroll = view.scrollTop;
      const { root, body, bar } = workArea();
      const head = html`<div class="options" style="margin-bottom:18px"></div>`;
      head.append(
        html`<strong title="${escape(pdf.file.name)}" style="max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escape(pdf.file.name)}</strong>`,
        html`<span class="note">Click to select, Shift-click for a range, drag to reorder.</span>`,
      );
      body.append(head);

      const grid = html`<div class="grid small"></div>`;
      pages.forEach((p, i) => {
        const item = html`<div class="item ${selected.has(p) ? "selected" : ""}" data-index="${i}" aria-selected="${selected.has(p)}">
          <span class="badge">${i + 1}</span>
          <div class="thumb"><div class="placeholder"></div></div>
          <div class="quicks">
            <button type="button" class="quick" title="Rotate left">${icons.rotateLeft}</button>
            <button type="button" class="quick" title="Rotate right">${icons.rotateRight}</button>
            <button type="button" class="quick danger" title="Delete page">${icons.trash}</button>
          </div>
          <div class="name">Page ${p.n}${p.rotation ? ` · ${p.rotation}°` : ""}</div>
        </div>`;
        const [left, right, del] = item.querySelectorAll(".quick");
        left.onclick = (e) => { e.stopPropagation(); rotate([p], -90); };
        right.onclick = (e) => { e.stopPropagation(); rotate([p], 90); };
        del.onclick = (e) => { e.stopPropagation(); remove([p]); };
        item.onclick = (e) => click(p, e, e.metaKey || e.ctrlKey);
        const cached = canvases.get(p.n);
        if (cached) { turn(cached, p.rotation); item.querySelector(".thumb").replaceChildren(cached); }
        grid.append(item);
      });
      body.append(grid);
      sortable(grid, (from, to) => { remember(); move(pages, from, to); render(); });

      const sel = pages.filter((p) => selected.has(p));
      const none = sel.length === 0;
      const selectAll = button(selected.size === pages.length ? "Select None" : "Select All", {
        icon: "select",
        onClick: () => { selected = selected.size === pages.length ? new Set() : new Set(pages); render(); },
      });
      const rotL = button("", { icon: "rotateLeft", title: "Rotate selected pages left", onClick: () => rotate(sel, -90) });
      const rotR = button("", { icon: "rotateRight", title: "Rotate selected pages right", onClick: () => rotate(sel, 90) });
      const del = button("", { icon: "trash", danger: true, title: "Delete selected pages", onClick: () => remove(sel) });
      const undoBtn = button("Undo", { onClick: undo });
      [rotL, rotR, del].forEach((b) => { b.disabled = none; });
      undoBtn.disabled = !history.length;
      const extract = button("Extract Selected", { onClick: () => save(true) });
      extract.disabled = none;
      bar.append(
        selectAll, rotL, rotR, del, undoBtn,
        html`<span class="summary">${none ? plural(pages.length, "page") : `${sel.length} of ${plural(pages.length, "page")} selected`}</span>`,
        html`<span class="spacer"></span>`,
        extract,
        button("Save PDF", { primary: true, big: true, onClick: () => save(false) }),
        button("", { icon: "folder", title: "Choose another PDF", onClick: choose }),
      );
      view.replaceChildren(root);
      view.scrollTop = scroll;
      observer = lazyThumbnails(grid, {
        width: 120,
        docOf: () => pdf.doc,
        pageOf: (el) => pages[+el.dataset.index].n,
        rotationOf: (el) => pages[+el.dataset.index].rotation,
        onRendered: (el, canvas) => canvases.set(pages[+el.dataset.index].n, canvas),
      });
    }

    render();
    return {
      add,
      choose,
      onKey(e, mod) {
        if (!pdf) return;
        if ((e.key === "Delete" || e.key === "Backspace") && selected.size) { e.preventDefault(); remove(pages.filter((p) => selected.has(p))); }
        else if (mod && e.key.toLowerCase() === "a") { e.preventDefault(); selected = new Set(pages); render(); }
        else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
        else if (e.key === "Escape" && selected.size) { selected = new Set(); render(); }
      },
      dispose: () => { observer?.disconnect(); pdf?.doc.loadingTask.destroy(); },
    };
  },
};

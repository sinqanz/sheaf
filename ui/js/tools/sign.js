// Sign PDF: draw, type or load a signature, place it on the pages, and add text such as the date.
import { html, escape, button, busy, safeName, toast, modal, segmented, icons } from "../ui.js";
import { renderPage, PDFDocument, StandardFonts, degrees, rgb } from "../pdf.js";
import { savePdf, pickFiles } from "../platform.js";
import { emptyState, workArea, loadPdf, offerSave, reportError } from "./common.js";

const SCRIPT_FONTS = `"Snell Roundhand", "Segoe Script", "Brush Script MT", "Apple Chancery", "URW Chancery L", "Z003", cursive`;
const INKS = [["#111111", "Black"], ["#1B3A8C", "Blue"]];

/** Crops the empty space around what's drawn on a canvas, and returns a PNG data URL and its size. */
function trimmed(canvas) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let top = height, left = width, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0) return null;
  const pad = 6;
  left = Math.max(0, left - pad); top = Math.max(0, top - pad);
  right = Math.min(width - 1, right + pad); bottom = Math.min(height - 1, bottom + pad);
  const out = document.createElement("canvas");
  out.width = right - left + 1;
  out.height = bottom - top + 1;
  out.getContext("2d").drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
  return { url: out.toDataURL("image/png"), width: out.width, height: out.height };
}

/** The dialog to make a signature: draw it, type it, or use a picture of it. */
function createSignature() {
  return modal((box, close) => {
    let tab = "draw";
    let ink = INKS[0][0];
    box.append(html`<h2>Create your signature</h2>`);
    const tabs = segmented([["draw", "Draw"], ["type", "Type"], ["image", "Picture"]], tab, (v) => { tab = v; show(); });
    box.append(tabs);
    const stage = html`<div></div>`;
    box.append(stage);
    const swatches = html`<div class="swatches"></div>`;
    for (const [color, label] of INKS) {
      const b = html`<button type="button" title="${label}" aria-label="${label} ink" style="background:${color}"></button>`;
      if (color === ink) b.classList.add("on");
      b.onclick = () => { ink = color; swatches.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); show(); };
      swatches.append(b);
    }
    const row = html`<div class="row"></div>`;
    const clear = button("Clear", {});
    const cancel = button("Cancel", { onClick: () => close(null) });
    const done = button("Use Signature", { primary: true });
    row.append(swatches, html`<span style="flex:1"></span>`, clear, cancel, done);
    box.append(row);

    // Drawing
    const pad = html`<canvas class="pad" aria-label="Draw your signature here"></canvas>`;
    let drawn = false, strokes = [];
    const ratio = Math.min(window.devicePixelRatio || 1, 2) * 1.5;
    const redraw = () => {
      const ctx = pad.getContext("2d");
      ctx.clearRect(0, 0, pad.width, pad.height);
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = ink; ctx.lineWidth = 3 * ratio;
      for (const s of strokes) {
        ctx.beginPath();
        ctx.moveTo(s[0].x, s[0].y);
        for (let i = 1; i < s.length - 1; i++) {
          const mx = (s[i].x + s[i + 1].x) / 2, my = (s[i].y + s[i + 1].y) / 2;
          ctx.quadraticCurveTo(s[i].x, s[i].y, mx, my);
        }
        const last = s[s.length - 1];
        ctx.lineTo(last.x + 0.01, last.y);
        ctx.stroke();
      }
    };
    pad.addEventListener("pointerdown", (e) => {
      pad.setPointerCapture(e.pointerId);
      const r = pad.getBoundingClientRect();
      strokes.push([{ x: (e.clientX - r.left) * ratio, y: (e.clientY - r.top) * ratio }]);
      drawn = true;
      redraw();
    });
    pad.addEventListener("pointermove", (e) => {
      if (!pad.hasPointerCapture(e.pointerId)) return;
      const r = pad.getBoundingClientRect();
      strokes[strokes.length - 1].push({ x: (e.clientX - r.left) * ratio, y: (e.clientY - r.top) * ratio });
      redraw();
    });

    // Typing
    const typed = html`<div class="typed"></div>`;
    const nameInput = html`<input class="input" placeholder="Type your name" aria-label="Your name" style="width:100%;margin-top:10px">`;
    nameInput.oninput = () => { typed.textContent = nameInput.value; };

    // A picture
    let picture = null;
    const pictureBox = html`<div class="typed" style="font-size:15px;color:#555;flex-direction:column;gap:12px"></div>`;
    const pick = button("Choose Picture…", { onClick: async () => {
      const [file] = await pickFiles("image", false);
      if (!file) return;
      const url = URL.createObjectURL(new Blob([await file.bytes()]));
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        const scale = Math.min(1, 1200 / img.naturalWidth);
        c.width = Math.round(img.naturalWidth * scale);
        c.height = Math.round(img.naturalHeight * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        picture = { url: c.toDataURL("image/png"), width: c.width, height: c.height };
        pictureBox.replaceChildren(html`<img src="${picture.url}" alt="" style="max-height:170px;max-width:100%">`);
        URL.revokeObjectURL(url);
      };
      img.onerror = () => toast("That picture couldn’t be opened.", { error: true });
      img.src = url;
    } });

    function show() {
      typed.style.color = ink;
      typed.style.fontFamily = SCRIPT_FONTS;
      swatches.style.visibility = tab === "image" ? "hidden" : "visible";
      clear.style.visibility = tab === "image" ? "hidden" : "visible";
      if (tab === "draw") {
        stage.replaceChildren(pad);
        requestAnimationFrame(() => {
          const w = Math.round(pad.clientWidth * ratio), h = Math.round(pad.clientHeight * ratio);
          if (pad.width !== w || pad.height !== h) { pad.width = w; pad.height = h; }
          redraw();
        });
      } else if (tab === "type") {
        stage.replaceChildren(typed, nameInput);
        nameInput.focus();
      } else {
        if (!picture) pictureBox.replaceChildren(html`<span>A photo or scan of your signature, ideally on white paper.</span>`, pick);
        stage.replaceChildren(pictureBox);
      }
    }
    clear.onclick = () => { strokes = []; drawn = false; nameInput.value = ""; typed.textContent = ""; redraw(); };

    done.onclick = () => {
      if (tab === "draw") {
        if (!drawn) return toast("Draw your signature first.", { error: true });
        return close(trimmed(pad));
      }
      if (tab === "type") {
        const text = nameInput.value.trim();
        if (!text) return toast("Type your name first.", { error: true });
        const c = document.createElement("canvas");
        c.width = 1600; c.height = 360;
        const ctx = c.getContext("2d");
        ctx.font = `150px ${SCRIPT_FONTS}`;
        ctx.fillStyle = ink;
        ctx.textBaseline = "middle";
        ctx.fillText(text, 40, 190, 1520);
        return close(trimmed(c));
      }
      if (!picture) return toast("Choose a picture first.", { error: true });
      close(picture);
    };
    show();
  });
}

export default {
  id: "sign",
  icon: "sign",
  name: "Sign PDF",
  color: "#8E4EC6",
  description: "Draw or type your signature and place it on any page.",
  kind: "pdf",
  multiple: false,

  mount({ view, tool, choose }) {
    let pdf = null;
    let pageNo = 1;
    let signature = null; // { url, width, height }
    let items = []; // { page, kind, x, y, w, h, url?, text?, size? }, in points on the page as shown
    let active = null;
    let scale = 1;
    let renderToken = 0;

    async function add(sources) {
      if (!sources.length) return;
      const loaded = await loadPdf(sources[0]);
      if (!loaded) return;
      pdf?.doc.loadingTask.destroy();
      pdf = loaded;
      pageNo = 1;
      items = [];
      active = null;
      render();
    }

    /** The middle of the part of the page you can see right now, in page points from the top. */
    function visibleMiddle(height) {
      const stage = view.querySelector(".page-stage");
      const bar = view.querySelector(".action-bar");
      if (!stage) return height / 2;
      const s = stage.getBoundingClientRect(), v = view.getBoundingClientRect();
      const top = Math.max(0, v.top - s.top);
      const bottom = Math.min(s.height, (bar ? bar.getBoundingClientRect().top : v.bottom) - s.top);
      return bottom > top ? (top + bottom) / 2 / scale : height / 2;
    }

    async function pageSize(n) {
      const page = await pdf.doc.getPage(n);
      const vp = page.getViewport({ scale: 1 });
      return { width: vp.width, height: vp.height };
    }

    async function placeSignature() {
      if (!signature) {
        signature = await createSignature();
        if (!signature) return;
      }
      const size = await pageSize(pageNo);
      const w = Math.min(180, size.width * 0.4);
      const h = w * (signature.height / signature.width);
      const middle = visibleMiddle(size.height);
      active = { page: pageNo, kind: "image", url: signature.url, x: (size.width - w) / 2, y: Math.max(0, Math.min(size.height - h, middle - h / 2)), w, h };
      items.push(active);
      render();
    }

    async function placeText(text) {
      const size = await pageSize(pageNo);
      const fontSize = 12;
      const w = Math.max(40, text.length * fontSize * 0.55);
      const h = fontSize * 1.25;
      const middle = visibleMiddle(size.height) + 40;
      active = { page: pageNo, kind: "text", text, size: fontSize, x: (size.width - w) / 2, y: Math.max(0, Math.min(size.height - h, middle)), w, h };
      items.push(active);
      render();
    }

    async function askText() {
      const text = await modal((box, close) => {
        box.append(html`<h2>Add text</h2>`);
        const input = html`<input class="input" style="width:100%" placeholder="For example your name or a place">`;
        box.append(input);
        const row = html`<div class="row"></div>`;
        row.append(button("Cancel", { onClick: () => close(null) }), button("Add", { primary: true, onClick: () => close(input.value.trim() || null) }));
        box.append(row);
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") close(input.value.trim() || null); });
        setTimeout(() => input.focus(), 0);
      });
      if (text) placeText(text);
    }

    async function save() {
      try {
        const bytes = await busy("Signing…", async () => {
          const doc = await PDFDocument.load(pdf.bytes);
          const font = await doc.embedFont(StandardFonts.Helvetica);
          const images = new Map();
          for (const item of items) {
            const page = doc.getPage(item.page - 1);
            const view = (await pdf.doc.getPage(item.page)).getViewport({ scale: 1 });
            const rot = ((page.getRotation().angle % 360) + 360) % 360;
            if (item.kind === "image") {
              if (!images.has(item.url)) images.set(item.url, await doc.embedPng(item.url));
              // The bottom-left corner of the box, as shown, is where the picture starts.
              const [x, y] = view.convertToPdfPoint(item.x, item.y + item.h);
              page.drawImage(images.get(item.url), { x, y, width: item.w, height: item.h, rotate: degrees(rot) });
            } else {
              const [x, y] = view.convertToPdfPoint(item.x + 1, item.y + item.h - item.size * 0.28);
              page.drawText(item.text, { x, y, size: item.size, font, color: rgb(0.07, 0.07, 0.07), rotate: degrees(rot) });
            }
          }
          doc.setProducer("Sheaf");
          return doc.save();
        });
        await offerSave(savePdf, bytes, `${safeName(pdf.file.baseName)} (signed).pdf`);
      } catch (error) {
        reportError(error, "Couldn’t save the signed PDF");
      }
    }

    function draggable(el, item) {
      el.addEventListener("pointerdown", (e) => {
        if (e.target.closest(".delete")) return;
        e.preventDefault();
        active = item;
        view.querySelectorAll(".placed").forEach((x) => x.classList.toggle("active", x === el));
        const resizing = Boolean(e.target.closest(".handle"));
        const start = { x: e.clientX, y: e.clientY, ix: item.x, iy: item.y, w: item.w, h: item.h, size: item.size };
        el.setPointerCapture(e.pointerId);
        const stage = el.parentElement.getBoundingClientRect();
        const maxW = stage.width / scale, maxH = stage.height / scale;
        const moveTo = (ev) => {
          const dx = (ev.clientX - start.x) / scale, dy = (ev.clientY - start.y) / scale;
          if (resizing) {
            const w = Math.max(24, Math.min(maxW - item.x, start.w + dx));
            const k = w / start.w;
            item.w = w;
            item.h = start.h * k;
            if (item.kind === "text") item.size = start.size * k;
          } else {
            item.x = Math.max(0, Math.min(maxW - item.w, start.ix + dx));
            item.y = Math.max(0, Math.min(maxH - item.h, start.iy + dy));
          }
          place(el, item);
        };
        const up = () => { el.removeEventListener("pointermove", moveTo); el.removeEventListener("pointerup", up); };
        el.addEventListener("pointermove", moveTo);
        el.addEventListener("pointerup", up);
      });
    }

    function place(el, item) {
      Object.assign(el.style, { left: `${item.x * scale}px`, top: `${item.y * scale}px`, width: `${item.w * scale}px`, height: `${item.h * scale}px` });
      const t = el.querySelector(".text");
      if (t) t.style.fontSize = `${item.size * scale}px`;
    }

    async function render() {
      if (!pdf) {
        view.replaceChildren(emptyState(tool, choose, {
          title: "Sign PDF",
          text: "Choose a PDF, create your signature, and place it where it belongs. You can add text, like today’s date, too.",
          buttonLabel: "Choose PDF",
        }));
        return;
      }
      const token = ++renderToken;
      const scroll = view.scrollTop;
      const { root, body, bar } = workArea();
      const layout = html`<div class="sign-layout"><div class="preview"></div><div class="side-panel"></div></div>`;
      const preview = layout.firstElementChild;
      const panel = layout.lastElementChild;

      panel.append(html`<h3>Your signature</h3>`);
      panel.append(signature
        ? html`<div class="sig-thumb"><img src="${signature.url}" alt="Your signature"></div>`
        : html`<p class="note" style="margin:0">You haven’t made one yet. It stays in Sheaf only until you close it.</p>`);
      panel.append(button(signature ? "Place on This Page" : "Create Signature", { primary: true, icon: "pen", onClick: placeSignature }));
      if (signature) panel.append(button("New Signature", { onClick: async () => { const s = await createSignature(); if (s) { signature = s; render(); } } }));
      panel.append(html`<div class="nav-sep" style="margin:4px 0"></div>`, html`<h3>Text</h3>`);
      panel.append(button("Add Today’s Date", { onClick: () => placeText(new Date().toLocaleDateString()) }));
      panel.append(button("Add Text…", { icon: "text", onClick: askText }));
      panel.append(html`<p class="note" style="margin:4px 0 0">Drag to move. Drag the green dot to resize.</p>`);

      const stage = html`<div class="page-stage"></div>`;
      preview.append(stage);
      const pager = html`<div class="pager"></div>`;
      const prev = button("", { icon: "left", title: "Previous page", onClick: () => { pageNo--; active = null; render(); } });
      const next = button("", { icon: "right", title: "Next page", onClick: () => { pageNo++; active = null; render(); } });
      prev.disabled = pageNo <= 1;
      next.disabled = pageNo >= pdf.doc.numPages;
      pager.append(prev, html`<span>Page ${pageNo} of ${pdf.doc.numPages}</span>`, next);
      preview.append(pager);
      body.append(layout);

      const placedCount = items.length;
      bar.append(
        button("Choose Another", { icon: "folder", onClick: choose }),
        html`<span class="summary">${placedCount ? `${placedCount} item${placedCount === 1 ? "" : "s"} placed` : "Nothing placed yet"}</span>`,
        html`<span class="spacer"></span>`,
      );
      const go = button("Save Signed PDF", { primary: true, big: true, onClick: save });
      go.disabled = !placedCount;
      bar.append(go);
      view.replaceChildren(root);

      const width = Math.max(320, Math.min(760, view.clientWidth - 250 - 24 - 48));
      const canvas = await renderPage(pdf.doc, pageNo, width);
      if (token !== renderToken) return;
      const size = await pageSize(pageNo);
      scale = parseFloat(canvas.style.width) / size.width;
      stage.append(canvas);
      view.scrollTop = scroll;
      for (const item of items.filter((i) => i.page === pageNo)) {
        const el = html`<div class="placed ${item === active ? "active" : ""}" role="img" aria-label="${item.kind === "image" ? "Signature" : escape(item.text)}">
          ${item.kind === "image" ? `<img src="${item.url}" alt="">` : `<div class="text">${escape(item.text)}</div>`}
          <span class="handle"></span>
          <button type="button" class="delete" title="Remove">${icons.x}</button>
        </div>`;
        el.querySelector(".delete").onclick = () => { items = items.filter((i) => i !== item); active = null; render(); };
        place(el, item);
        draggable(el, item);
        stage.append(el);
      }
    }

    const onResize = () => { if (pdf) render(); };
    let resizeTimer;
    const resized = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(onResize, 200); };
    window.addEventListener("resize", resized);

    render();
    return {
      add,
      choose,
      onKey(e) {
        if ((e.key === "Delete" || e.key === "Backspace") && active) {
          e.preventDefault();
          items = items.filter((i) => i !== active);
          active = null;
          render();
        }
      },
      dispose: () => { window.removeEventListener("resize", resized); pdf?.doc.loadingTask.destroy(); },
    };
  },
};

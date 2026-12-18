// Small building blocks shared by every tool.
import { ui as icons } from "./icons.js";
import { reveal, isApp } from "./platform.js";

export const $ = (sel, root = document) => root.querySelector(sel);

/** Builds an element from an HTML string. */
export function html(strings, ...values) {
  const t = document.createElement("template");
  t.innerHTML = String.raw({ raw: strings }, ...values).trim();
  return t.content.firstElementChild;
}

export const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function toast(message, { error = false, path = null, folder = false } = {}) {
  const el = html`<div class="toast ${error ? "error" : ""}"><span>${escape(message)}</span></div>`;
  if (path && isApp) {
    const b = html`<button type="button">${folder ? "Open Folder" : "Show in Folder"}</button>`;
    b.onclick = () => reveal(path);
    el.append(b);
  }
  $(".toasts").append(el);
  setTimeout(() => el.remove(), error ? 7000 : 6000);
}

let busyDepth = 0;
/** Shows "Working…" over everything while `task` runs. `task` gets a function to update the text. */
export async function busy(text, task) {
  const overlay = $(".busy");
  const label = $(".busy-text");
  label.textContent = text;
  busyDepth++;
  // Only show it for work that takes a moment, so quick actions don't flicker.
  const timer = setTimeout(() => { overlay.hidden = false; }, 150);
  try {
    return await task((t) => { label.textContent = t; });
  } finally {
    clearTimeout(timer);
    if (--busyDepth === 0) overlay.hidden = true;
  }
}

/** Lets the items of `container` be dragged into a new order. Calls `onMove(from, to)`. */
export function sortable(container, onMove) {
  container.addEventListener("pointerdown", (down) => {
    if (down.button !== 0) return;
    const item = down.target.closest("[data-index]");
    if (!item || down.target.closest("button, input, select")) return;
    const from = +item.dataset.index;
    const rect = item.getBoundingClientRect();
    const offset = { x: down.clientX - rect.left, y: down.clientY - rect.top };
    let ghost = null, marker = null, to = from, started = false;

    const begin = () => {
      started = true;
      item.classList.add("dragging");
      ghost = html`<div class="ghost"></div>`;
      const copy = item.cloneNode(true);
      copy.classList.remove("dragging", "selected");
      copy.style.width = `${rect.width}px`;
      ghost.append(copy);
      document.body.append(ghost);
      marker = html`<div class="drop-marker"></div>`;
      container.style.position = "relative";
      container.append(marker);
    };

    const move = (e) => {
      if (!started) {
        if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 6) return;
        begin();
      }
      ghost.style.transform = `translate(${e.clientX - offset.x}px, ${e.clientY - offset.y}px) scale(0.9)`;
      // The nearest item decides where it lands: before it, or after it.
      const items = [...container.querySelectorAll("[data-index]")];
      let best = null, bestDist = Infinity;
      for (const el of items) {
        const r = el.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        if (d < bestDist) { bestDist = d; best = { el, r }; }
      }
      if (!best) return;
      const after = e.clientX > best.r.left + best.r.width / 2;
      const target = +best.el.dataset.index;
      to = after ? target + 1 : target;
      if (to > from) to--; // the item itself leaves its old place first
      const c = container.getBoundingClientRect();
      const x = (after ? best.r.right + 7 : best.r.left - 9) - c.left;
      Object.assign(marker.style, { left: `${x}px`, top: `${best.r.top - c.top}px`, height: `${best.r.height}px` });
      autoScroll(container, e.clientY);
    };

    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!started) return;
      ghost.remove();
      marker.remove();
      item.classList.remove("dragging");
      // A drag isn't a click: swallow the click that may follow it right away, and only that one.
      const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
      if (to !== from) onMove(from, to);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
}

function autoScroll(container, y) {
  const view = container.closest(".view");
  if (!view) return;
  const r = view.getBoundingClientRect();
  if (y < r.top + 50) view.scrollTop -= 14;
  else if (y > r.bottom - 90) view.scrollTop += 14;
}

/** Moves item `from` to position `to` in `list`. */
export function move(list, from, to) {
  const [x] = list.splice(from, 1);
  list.splice(to, 0, x);
}

/** A segmented control. `options` is [[value, label], …]. */
export function segmented(options, value, onChange) {
  const el = html`<div class="segmented" role="radiogroup"></div>`;
  for (const [v, label] of options) {
    const b = html`<button type="button" role="radio">${escape(label)}</button>`;
    const sync = () => {
      for (const x of el.children) x.classList.toggle("on", x === b);
      for (const x of el.children) x.setAttribute("aria-checked", String(x === b));
    };
    if (v === value) b.classList.add("on");
    b.setAttribute("aria-checked", String(v === value));
    b.onclick = () => { sync(); onChange(v); };
    el.append(b);
  }
  return el;
}

/** A dialog. Resolves with the value passed to `close`, or null when cancelled. */
export function modal(build) {
  return new Promise((resolve) => {
    const back = html`<div class="modal-back"><div class="modal" role="dialog" aria-modal="true"></div></div>`;
    const box = back.firstElementChild;
    const close = (value = null) => {
      back.remove();
      window.removeEventListener("keydown", onKey, true);
      resolve(value);
    };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(null); } };
    window.addEventListener("keydown", onKey, true);
    back.addEventListener("pointerdown", (e) => { if (e.target === back) close(null); });
    build(box, close);
    document.body.append(back);
  });
}

export function button(label, { icon, primary = false, big = false, danger = false, onClick, title } = {}) {
  const b = html`<button type="button" class="btn ${primary ? "primary" : ""} ${big ? "big" : ""} ${danger ? "danger" : ""}">${icon ? icons[icon] : ""}<span>${escape(label)}</span></button>`;
  if (!label) { b.classList.add("icon-btn"); b.querySelector("span").remove(); }
  if (title) { b.title = title; b.setAttribute("aria-label", title); }
  if (onClick) b.onclick = onClick;
  return b;
}

/** "a.pdf, b.pdf and 3 more" */
export function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** A file name that's safe on every system. */
export function safeName(name) {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/\s+/g, " ").trim() || "Document";
}

export { icons };

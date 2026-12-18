// Reading PDFs: PDF.js draws the pages, pdf-lib changes and writes them. Both run right here.
import "./polyfills.mjs"; // first, so PDF.js finds everything it needs
import * as pdfjs from "../vendor/pdfjs/pdf.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("./pdf-worker.mjs", import.meta.url).href;

const base = new URL("../vendor/pdfjs/", import.meta.url).href;

export const { PDFDocument, degrees, rgb, StandardFonts } = window.PDFLib;

export class ProtectedError extends Error {}

/** Opens a PDF for drawing its pages. Works on a copy, since PDF.js takes over the bytes it's given. */
export async function openForView(bytes) {
  const task = pdfjs.getDocument({
    data: bytes.slice(),
    cMapUrl: base + "cmaps/",
    cMapPacked: true,
    standardFontDataUrl: base + "standard_fonts/",
    wasmUrl: base + "wasm/",
    isEvalSupported: false,
    enableXfa: false,
  });
  try {
    return await task.promise;
  } catch (error) {
    if (error?.name === "PasswordException") throw new ProtectedError("password");
    throw error;
  }
}

/** Opens a PDF for changing it. */
export async function openForEdit(bytes) {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    if (/encrypt/i.test(String(error?.message))) throw new ProtectedError("encrypted");
    throw error;
  }
}

/** A friendly sentence for something that went wrong with `file`. */
export function explain(error, name) {
  if (error instanceof ProtectedError) return `“${name}” is password-protected. Sheaf can’t change protected PDFs yet.`;
  if (/Invalid PDF|No PDF header|parse/i.test(String(error?.message))) return `“${name}” doesn’t look like a PDF, or it’s damaged.`;
  return `Something went wrong with “${name}”: ${error?.message || error}`;
}

/** Draws page `number` (1-based) into a canvas that's `width` CSS pixels wide. */
export async function renderPage(doc, number, width, { rotation = 0 } = {}) {
  const page = await doc.getPage(number);
  const base = page.getViewport({ scale: 1, rotation: (page.rotate + rotation) % 360 });
  const scale = width / base.width;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const viewport = page.getViewport({ scale: scale * ratio, rotation: (page.rotate + rotation) % 360 });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  canvas.style.width = `${Math.round(viewport.width / ratio)}px`;
  canvas.style.height = `${Math.round(viewport.height / ratio)}px`;
  await page.render({ canvas, canvasContext: canvas.getContext("2d"), viewport }).promise;
  page.cleanup();
  return canvas;
}

/**
 * Draws a page at a given resolution (dots per inch), for saving it as a picture. Drawn the way it would
 * be printed, which also keeps going while the window is hidden (drawing for the screen waits for it).
 */
export async function renderForExport(doc, number, dpi) {
  const page = await doc.getPage(number);
  const viewport = page.getViewport({ scale: dpi / 72 });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport, background: "#fff", intent: "print" }).promise;
  page.cleanup();
  return canvas;
}

/**
 * Draws thumbnails into the `.thumb` boxes of `container` as they scroll into view, a couple at a time.
 * `pageOf(element)` says which page an element shows, and `docOf(element)` which document.
 */
export function lazyThumbnails(container, { width = 150, docOf, pageOf, rotationOf = () => 0, onRendered = () => {} }) {
  const queue = [];
  let running = 0;
  const pump = () => {
    while (running < 2 && queue.length) {
      const el = queue.shift();
      running++;
      renderPage(docOf(el), pageOf(el), width)
        .then((canvas) => {
          onRendered(el, canvas);
          const box = el.querySelector(".thumb");
          if (!box) return;
          turn(canvas, rotationOf(el));
          box.replaceChildren(canvas);
        })
        .catch(() => {})
        .finally(() => { running--; pump(); });
    }
  };
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      seen.unobserve(entry.target);
      queue.push(entry.target);
    }
    pump();
  }, { root: container.closest(".view"), rootMargin: "400px" });
  container.querySelectorAll("[data-index]").forEach((el) => {
    if (!el.querySelector(".thumb canvas")) seen.observe(el);
  });
  return seen;
}

/**
 * Turns a thumbnail by `deg` degrees. On its side it would stick out of its box (which is 0.77 as wide
 * as it's tall), so it's shrunk just as much as needed.
 */
export function turn(canvas, deg) {
  const r = canvas.width / canvas.height, box = 0.77;
  const sideways = Math.abs(deg % 180) === 90;
  const scale = r < box ? box : Math.min(1, r);
  canvas.style.transform = deg ? `rotate(${deg}deg)${sideways && scale < 1 ? ` scale(${scale.toFixed(3)})` : ""}` : "";
}

/**
 * Parses page ranges like "1-3, 5, 8-" for a document with `count` pages.
 * Returns a list of ranges [from, to] (1-based, inclusive), or throws with a friendly message.
 */
export function parseRanges(text, count) {
  const parts = text.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error("Type the pages you want, like 1-3, 5.");
  return parts.map((part) => {
    const m = part.match(/^(\d+)?\s*(?:[-–]\s*(\d+)?)?$/);
    if (!m || (!m[1] && !m[2])) throw new Error(`“${part}” isn’t a page or a range.`);
    const isRange = part.includes("-") || part.includes("–");
    const from = m[1] ? +m[1] : 1;
    const to = isRange ? (m[2] ? +m[2] : count) : from;
    if (from < 1 || to > count || from > to) throw new Error(`“${part}” is outside pages 1–${count}.`);
    return [from, to];
  });
}

export { pdfjs };

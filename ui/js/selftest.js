// A self-test for the real app: `sheaf --self-test <folder>` runs it inside the window, writes the
// results to <folder>/selftest.json and quits (exit code 0 when everything passed).
// It covers what can't be checked in a plain browser: saving and reading files through the app,
// and PDF.js and pdf-lib working inside the system's web view.
import { internal, quit } from "./platform.js";
import { openForView, openForEdit, renderForExport, parseRanges, PDFDocument, StandardFonts, degrees, rgb } from "./pdf.js";
import { jpegOrientation } from "./tools/images-to-pdf.js";
import { label, anchor } from "./tools/page-numbers.js";

async function makePdf(pages, rotation = 0) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([595, 842]);
    page.drawText(`Page ${i}`, { x: 60, y: 700, size: 48, font, color: rgb(0.1, 0.1, 0.1) });
    if (rotation) page.setRotation(degrees(rotation));
  }
  return doc.save();
}

/** True when the canvas has something dark on it, so the page was really drawn. */
function hasInk(canvas) {
  const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 0; i < data.length; i += 4) if (data[i] < 100 && data[i + 3] > 0) return true;
  return false;
}

export async function run(folder) {
  const sep = folder.includes("\\") && !folder.includes("/") ? "\\" : "/";
  const at = (name) => folder.replace(/[\\/]$/, "") + sep + name;
  const steps = [];
  const errors = [];
  for (const level of ["warn", "error"]) {
    const original = console[level].bind(console);
    console[level] = (...args) => { errors.push(`${level}: ${args.map(String).join(" ").slice(0, 300)}`); original(...args); };
  }
  window.addEventListener("error", (e) => errors.push(`error: ${e.message} @ ${e.filename}:${e.lineno}`));
  window.addEventListener("unhandledrejection", (e) => errors.push(`unhandled: ${e.reason?.name}: ${e.reason?.message}`));
  const step = async (name, fn) => {
    try {
      // No step may hang the test: after 15 seconds it counts as failed.
      const detail = await Promise.race([fn(), new Promise((_, no) => setTimeout(() => no(new Error("timed out after 15 s")), 15000))]);
      steps.push({ name, ok: true, detail: detail ?? "" });
    } catch (error) {
      steps.push({ name, ok: false, detail: `${error?.name}: ${error?.message}\n${error?.stack || ""}` });
    }
  };

  let a, b, merged;
  await step("PDF.js can start its background worker", () => new Promise((resolve, reject) => {
    const w = new Worker(new URL("./pdf-worker.mjs", import.meta.url), { type: "module" });
    w.onerror = (e) => reject(new Error(`worker error: ${e.message || "(no message)"} ${e.filename || ""}:${e.lineno || ""}`));
    w.onmessageerror = () => reject(new Error("worker message error"));
    // PDF.js's worker says "ready" (a "test" handshake) once it has loaded.
    w.onmessage = (e) => { w.terminate(); resolve(JSON.stringify(e.data).slice(0, 120)); };
    setTimeout(() => { w.terminate(); reject(new Error("the worker never spoke")); }, 8000);
  }));
  await step("save and read back a file (with an accent and spaces in its name)", async () => {
    a = await makePdf(2);
    const path = await internal.write(at("Ünïcode test a.pdf"), a);
    const back = new Uint8Array(await internal.fromPath(path).load());
    if (back.length !== a.length) throw new Error(`read ${back.length} bytes, wrote ${a.length}`);
    return path;
  });
  await step("never replace an existing file when saving several", async () => {
    const first = await internal.write(at("same.pdf"), a, true);
    const second = await internal.write(at("same.pdf"), a, true);
    if (first === second) throw new Error("the second file replaced the first");
    return second;
  });
  await step("the app can fetch its own font files (fetch)", async () => {
    const url = new URL("../vendor/pdfjs/standard_fonts/FoxitSansBold.pfb", import.meta.url).href;
    const r = await fetch(url);
    const b = await r.arrayBuffer();
    return `${url} → ${r.status}, ${b.byteLength} bytes`;
  });
  await step("PDF.js draws shapes (no fonts needed)", async () => {
    const d = await PDFDocument.create();
    d.addPage([200, 200]).drawRectangle({ x: 20, y: 20, width: 160, height: 160, color: rgb(0, 0, 0) });
    const doc = await openForView(await d.save());
    const canvas = await renderForExport(doc, 1, 36);
    const ink = hasInk(canvas);
    doc.loadingTask.destroy();
    if (!ink) throw new Error("even a black square came out blank");
    return "a black square";
  });
  await step("PDF.js opens a PDF", async () => {
    const doc = await openForView(await makePdf(1));
    const n = doc.numPages;
    doc.loadingTask.destroy();
    return `${n} page`;
  });
  await step("PDF.js prepares a page", async () => {
    const doc = await openForView(await makePdf(1));
    const page = await doc.getPage(1);
    const vp = page.getViewport({ scale: 1 });
    const ops = await page.getOperatorList();
    doc.loadingTask.destroy();
    return `${vp.width}×${vp.height}, ${ops.fnArray.length} drawing steps`;
  });
  await step("PDF.js draws a page with text in the web view", async () => {
    const doc = await openForView(a);
    const canvas = await renderForExport(doc, 1, 24);
    if (!hasInk(canvas)) throw new Error("the page came out blank");
    doc.loadingTask.destroy();
    return `${canvas.width}×${canvas.height}`;
  });
  await step("merge two PDFs", async () => {
    b = await makePdf(3, 90);
    merged = await PDFDocument.create();
    for (const bytes of [a, b]) {
      const src = await PDFDocument.load(bytes);
      (await merged.copyPages(src, src.getPageIndices())).forEach((p) => merged.addPage(p));
    }
    const bytes = await merged.save();
    await internal.write(at("merged.pdf"), bytes);
    const check = await openForEdit(bytes);
    if (check.getPageCount() !== 5) throw new Error(`${check.getPageCount()} pages instead of 5`);
    merged = bytes;
    return "5 pages";
  });
  await step("split by ranges", async () => {
    const ranges = parseRanges("1-2, 3-", 5);
    const src = await PDFDocument.load(merged);
    for (const [from, to] of ranges) {
      const out = await PDFDocument.create();
      (await out.copyPages(src, Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i))).forEach((p) => out.addPage(p));
      await internal.write(at(`split ${from}-${to}.pdf`), await out.save(), true);
    }
    let rejected = false;
    try { parseRanges("4-9", 5); } catch { rejected = true; }
    if (!rejected) throw new Error("a range past the last page was accepted");
    return JSON.stringify(ranges);
  });
  await step("page numbers land in the right corner, also on turned pages", async () => {
    const doc = await PDFDocument.load(merged);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const view = await openForView(merged);
    for (let i = 0; i < doc.getPageCount(); i++) {
      const page = doc.getPage(i);
      const vp = (await view.getPage(i + 1)).getViewport({ scale: 1 });
      const text = label("page-n-of", i + 1, 5);
      const [u, v] = anchor("bottom-right", vp.width, vp.height, font.widthOfTextAtSize(text, 11), 11);
      const [x, y] = vp.convertToPdfPoint(u, v);
      page.drawText(text, { x, y, size: 11, font, rotate: degrees(page.getRotation().angle) });
    }
    const bytes = await doc.save();
    await internal.write(at("numbered.pdf"), bytes);
    // Draw the turned page 3 and look for ink in its bottom-right corner, where the number should be.
    const shown = await openForView(bytes);
    const canvas = await renderForExport(shown, 3, 72);
    const ctx = canvas.getContext("2d");
    const corner = ctx.getImageData(canvas.width - 140, canvas.height - 45, 130, 35).data;
    let ink = false;
    for (let i = 0; i < corner.length; i += 4) if (corner[i] < 120) { ink = true; break; }
    view.loadingTask.destroy(); shown.loadingTask.destroy();
    if (!ink) throw new Error("no number in the bottom-right corner of the turned page");
    return `page 3 is ${canvas.width}×${canvas.height} as shown`;
  });
  await step("pictures to PDF", async () => {
    const c = document.createElement("canvas");
    c.width = 400; c.height = 300;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1F9D62"; ctx.fillRect(0, 0, 400, 300);
    const png = new Uint8Array(await (await new Promise((r) => c.toBlob(r, "image/png"))).arrayBuffer());
    const jpg = new Uint8Array(await (await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9))).arrayBuffer());
    if (jpegOrientation(jpg) !== 1) throw new Error("a fresh JPEG reads as turned");
    const doc = await PDFDocument.create();
    for (const [kind, bytes] of [["png", png], ["jpg", jpg]]) {
      const img = kind === "png" ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      doc.addPage([595, 842]).drawImage(img, { x: 50, y: 400, width: 400, height: 300 });
    }
    await internal.write(at("pictures.pdf"), await doc.save());
    return "2 pages";
  });
  await step("pages to pictures", async () => {
    const doc = await openForView(a);
    const canvas = await renderForExport(doc, 1, 150);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    await internal.write(at("page 1.png"), new Uint8Array(await blob.arrayBuffer()));
    doc.loadingTask.destroy();
    return `${canvas.width}×${canvas.height}`;
  });

  const ok = steps.every((s) => s.ok);
  const report = JSON.stringify({ ok, userAgent: navigator.userAgent, steps, errors }, null, 2);
  await internal.write(at("selftest.json"), new TextEncoder().encode(report));
  quit(ok ? 0 : 1);
}

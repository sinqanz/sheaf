// What every tool shares: the empty state with its drop zone, and the work area with a bar of actions.
import { toolIcon } from "../icons.js";
import { html, escape, button, toast, busy } from "../ui.js";
import { openForView, openForEdit, explain } from "../pdf.js";

export function emptyState(tool, choose, { title, text, buttonLabel }) {
  const el = html`<div class="empty"><div class="dropzone">
    ${toolIcon(tool.icon, tool.color)}
    <h2>${escape(title)}</h2>
    <p>${escape(text)}</p>
    <div class="choose"></div>
    <p class="hint">or drop ${tool.kind === "pdf" ? (tool.multiple ? "PDFs" : "a PDF") : "pictures"} here</p>
  </div></div>`;
  el.querySelector(".choose").append(button(buttonLabel, { primary: true, big: true, onClick: choose }));
  return el;
}

/** The work area: a body that scrolls, and a bar of options and actions along the bottom. */
export function workArea() {
  const root = html`<div class="work"><div class="work-body"></div><div class="action-bar"></div></div>`;
  return { root, body: root.firstElementChild, bar: root.lastElementChild };
}

/**
 * Loads one PDF for a tool that works on a single document: for viewing (PDF.js) and its bytes for
 * saving later (pdf-lib). Shows a friendly message and returns null when it can't be opened.
 */
export async function loadPdf(file) {
  try {
    return await busy(`Opening “${file.name}”…`, async () => {
      const bytes = await file.bytes();
      // pdf-lib tells us early whether the file can be changed at all (for example, if it's protected).
      await openForEdit(bytes);
      const doc = await openForView(bytes);
      return { file, bytes, doc };
    });
  } catch (error) {
    toast(explain(error, file.name), { error: true });
    return null;
  }
}

/** Saves `bytes` as a PDF after asking where, and says where it went. */
export async function offerSave(savePdf, bytes, name) {
  const path = await savePdf(bytes, name);
  if (path) toast(`Saved “${path.split(/[\\/]/).pop()}”`, { path });
  return path;
}

export function reportError(error, what = "That didn’t work") {
  console.error(error);
  toast(`${what}: ${error?.message || error}`, { error: true });
}

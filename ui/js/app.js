// Sheaf: the window's layout, the list of tools, and moving between them.
import { toolIcon, homeIcon, ui as icons } from "./icons.js";
import { $, html, escape, toast } from "./ui.js";
import { isMac, onFileDrop, pickFiles, accepts, selfTestFolder, launchFiles } from "./platform.js";
import merge from "./tools/merge.js";
import split from "./tools/split.js";
import organize from "./tools/organize.js";
import sign from "./tools/sign.js";
import imagesToPdf from "./tools/images-to-pdf.js";
import pdfToImages from "./tools/pdf-to-images.js";
import pageNumbers from "./tools/page-numbers.js";

export const tools = [merge, split, organize, sign, imagesToPdf, pdfToImages, pageNumbers];

if (isMac) document.documentElement.classList.add("mac");

const nav = $(".tools-nav");
const view = $(".view");
const title = $(".view-title");
const actions = $(".toolbar-actions");
let current = null; // { tool, instance }

function navButton(id, label, iconSvg) {
  const b = html`<button type="button" class="nav-item" data-id="${id}">${iconSvg}<span>${escape(label)}</span></button>`;
  b.onclick = () => open(id);
  return b;
}

nav.append(navButton("home", "All Tools", homeIcon()), html`<div class="nav-sep"></div>`);
for (const t of tools) nav.append(navButton(t.id, t.name, toolIcon(t.icon, t.color)));
$(".lock").innerHTML = icons.lock;
$(".drop-icon").innerHTML = icons.download;

function showHome() {
  title.textContent = "All Tools";
  actions.replaceChildren();
  const home = html`<div class="home">
    <h2>What would you like to do?</h2>
    <p>Pick a tool, or drop files anywhere in this window. Your files stay on this computer.</p>
    <div class="tool-grid"></div>
  </div>`;
  for (const t of tools) {
    const card = html`<button type="button" class="tool-card" style="--tool:${t.color}">
      ${toolIcon(t.icon, t.color)}
      <h3>${escape(t.name)}</h3>
      <p>${escape(t.description)}</p>
    </button>`;
    card.onclick = () => open(t.id);
    $(".tool-grid", home).append(card);
  }
  view.replaceChildren(home);
}

/** Opens a tool (or "home"), optionally handing it files right away. */
export function open(id, files = null) {
  if (current?.instance?.dispose) current.instance.dispose();
  current = null;
  view.scrollTop = 0;
  for (const b of nav.querySelectorAll(".nav-item")) b.classList.toggle("active", b.dataset.id === id);
  if (id === "home") {
    showHome();
    return;
  }
  const tool = tools.find((t) => t.id === id);
  title.textContent = tool.name;
  actions.replaceChildren();
  const instance = tool.mount({
    view,
    actions,
    tool,
    choose: async () => instance.add(await pickFiles(tool.kind, tool.multiple)),
  });
  current = { tool, instance };
  if (files?.length) instance.add(files);
}

/** Files dropped on the window go to the open tool, or to the best tool for them. */
function dropped(files) {
  if (!files.length) return;
  const pdfs = files.filter((f) => accepts("pdf", f.name));
  const images = files.filter((f) => accepts("image", f.name));
  if (current) {
    const fitting = current.tool.kind === "pdf" ? pdfs : images;
    if (fitting.length) return current.instance.add(current.tool.multiple ? fitting : fitting.slice(0, 1));
    if (images.length && !pdfs.length) return open("images-to-pdf", images);
    if (pdfs.length) return open(pdfs.length > 1 ? "merge" : "organize", pdfs);
  } else {
    if (images.length && !pdfs.length) return open("images-to-pdf", images);
    if (pdfs.length > 1) return open("merge", pdfs);
    if (pdfs.length === 1) return open("organize", pdfs);
  }
  toast("Sheaf works with PDFs and pictures (PNG, JPG and more).", { error: true });
}

onFileDrop({
  hover: (on) => { $(".drop-overlay").hidden = !on; },
  drop: dropped,
});

window.addEventListener("keydown", (e) => {
  const mod = isMac ? e.metaKey : e.ctrlKey;
  if (mod && e.key.toLowerCase() === "o" && current) {
    e.preventDefault();
    current.instance.choose?.();
    return;
  }
  if (current?.instance?.onKey && !e.target.closest("input, textarea, select")) current.instance.onKey(e, mod);
});

// Don't let a stray drop or a right-click make the window behave like a web page.
window.addEventListener("contextmenu", (e) => {
  if (!e.target.closest("input, textarea")) e.preventDefault();
});

open("home");

// Files Sheaf was opened with go to the right tool, just like dropped files.
launchFiles(dropped).then(({ files, tool }) => {
  if (tool && tools.some((t) => t.id === tool)) open(tool, files);
  else if (files.length) dropped(files);
});

selfTestFolder().then(async (folder) => {
  if (!folder) return;
  const { run } = await import("./selftest.js");
  run(folder);
});

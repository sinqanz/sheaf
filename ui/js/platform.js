// The bridge to the computer: picking, opening and saving files.
// In the app this goes through Tauri and the system's own dialogs. When the page runs in a plain
// browser (only while developing), it falls back to a file picker and downloads.

const tauri = window.__TAURI__;
export const isApp = Boolean(tauri);
export const isMac = /Mac/.test(navigator.platform) || /Mac OS X/.test(navigator.userAgent);

const PDF = ["pdf"];
const IMAGES = ["png", "jpg", "jpeg", "webp", "gif", "bmp", "heic", "heif"];

/** A file to work with: its name, and its bytes once asked for. */
export class SourceFile {
  constructor(name, load, path = null) {
    this.name = name;
    this.path = path;
    this.load = load;
    this.cache = null;
  }
  async bytes() {
    if (!this.cache) this.cache = new Uint8Array(await this.load());
    return this.cache;
  }
  get extension() {
    return this.name.split(".").pop().toLowerCase();
  }
  get baseName() {
    return this.name.replace(/\.[^.]+$/, "");
  }
}

const nameOf = (path) => path.split(/[\\/]/).pop();

function fromPath(path) {
  return new SourceFile(nameOf(path), () => tauri.core.invoke("read_file", { path }), path);
}

function fromBrowserFile(file) {
  return new SourceFile(file.name, () => file.arrayBuffer());
}

export function accepts(kind, name) {
  const ext = name.split(".").pop().toLowerCase();
  return (kind === "pdf" ? PDF : IMAGES).includes(ext);
}

/** Asks for files. `kind` is "pdf" or "image". */
export async function pickFiles(kind, multiple = true) {
  if (isApp) {
    const paths = await tauri.core.invoke("pick_files", { kind, multiple });
    return paths.map(fromPath);
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = multiple;
    input.accept = kind === "pdf" ? ".pdf,application/pdf" : IMAGES.map((e) => "." + e).join(",");
    input.onchange = () => resolve([...input.files].map(fromBrowserFile));
    input.addEventListener("cancel", () => resolve([]));
    input.click();
  });
}

function download(bytes, name, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function write(path, bytes, unique = false) {
  const headers = { "x-path": encodeURIComponent(path) };
  if (unique) headers["x-unique"] = "1";
  return tauri.core.invoke("write_file", bytes, { headers });
}

/** Asks where to save one PDF and saves it. Returns the path, or null when cancelled. */
export async function savePdf(bytes, suggestedName) {
  if (!isApp) {
    download(bytes, suggestedName, "application/pdf");
    return suggestedName;
  }
  const path = await tauri.core.invoke("pick_save", { name: suggestedName });
  if (!path) return null;
  const finalPath = /\.pdf$/i.test(path) ? path : path + ".pdf";
  return write(finalPath, bytes);
}

/**
 * Asks for a folder and saves several files into it, never replacing a file that's already there.
 * `files` is a list of { name, bytes } or a function that yields them one by one (to save memory).
 * Returns { folder, paths }, or null when cancelled.
 */
export async function saveMany(files, onProgress = () => {}) {
  const folder = isApp ? await tauri.core.invoke("pick_folder") : "Downloads";
  if (!folder) return null;
  const sep = folder.includes("\\") && !folder.includes("/") ? "\\" : "/";
  const paths = [];
  let i = 0;
  for await (const file of typeof files === "function" ? files() : files) {
    onProgress(++i);
    if (isApp) {
      paths.push(await write(folder.replace(/[\\/]$/, "") + sep + file.name, file.bytes, true));
    } else {
      download(file.bytes, file.name, file.type || "application/octet-stream");
      paths.push(file.name);
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  return { folder, paths };
}

/** Shows a file or folder in Finder, File Explorer or the file manager. */
export function reveal(path) {
  if (isApp && path) tauri.core.invoke("reveal", { path });
}

/**
 * Calls `handlers.drop(files)` when files are dropped on the window, and `handlers.hover(bool)`
 * while they're dragged over it.
 */
export function onFileDrop(handlers) {
  if (isApp) {
    const { listen } = tauri.event;
    listen("tauri://drag-enter", () => handlers.hover(true));
    listen("tauri://drag-leave", () => handlers.hover(false));
    listen("tauri://drag-drop", (event) => {
      handlers.hover(false);
      handlers.drop((event.payload.paths || []).map(fromPath));
    });
    return;
  }
  let depth = 0;
  window.addEventListener("dragenter", (e) => {
    if (![...e.dataTransfer.types].includes("Files")) return;
    e.preventDefault();
    if (depth++ === 0) handlers.hover(true);
  });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("dragleave", () => {
    if (--depth <= 0) { depth = 0; handlers.hover(false); }
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    depth = 0;
    handlers.hover(false);
    handlers.drop([...e.dataTransfer.files].map(fromBrowserFile));
  });
}

/**
 * Files Sheaf was asked to open (command line, double-click, "Open With"), and the tool to use if one was named.
 * Files that arrive later, while Sheaf is open, go to `onLater`.
 */
export async function launchFiles(onLater) {
  if (!isApp) return { files: [], tool: null };
  tauri.event.listen("open-files", (event) => onLater((event.payload || []).map(fromPath)));
  const [paths, tool] = await tauri.core.invoke("launch_files");
  return { files: paths.map(fromPath), tool };
}

/** For the automated self-test: the folder to work in, if the app was started with `--self-test <folder>`. */
export async function selfTestFolder() {
  return isApp ? tauri.core.invoke("self_test_folder") : null;
}

export function quit(code) {
  if (isApp) tauri.core.invoke("quit", { code });
}

export const internal = { write, fromPath };

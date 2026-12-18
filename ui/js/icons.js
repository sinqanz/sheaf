// Flat, chunky icons: a coloured tile with a simple white shape on it. Drawn on a 48 × 48 grid.

/** A sheet of paper with a folded corner, top-left at (x, y). */
const page = (x, y, w, h, fill = "#fff", fold = 7) => `
  <path d="M${x + 3} ${y}H${x + w - fold}L${x + w} ${y + fold}V${y + h - 3}Q${x + w} ${y + h} ${x + w - 3} ${y + h}H${x + 3}Q${x} ${y + h} ${x} ${y + h - 3}V${y + 3}Q${x} ${y} ${x + 3} ${y}Z" fill="${fill}"/>
  <path d="M${x + w - fold} ${y}V${y + fold - 2}Q${x + w - fold} ${y + fold} ${x + w - fold + 2} ${y + fold}H${x + w}Z" fill="rgba(0,0,0,0.14)"/>`;

const tile = (color, body) =>
  `<svg viewBox="0 0 48 48" class="icon" aria-hidden="true"><rect width="48" height="48" rx="12" fill="${color}"/>${body}</svg>`;

const glyph = (color) => ({
  merge: `${page(9, 10, 17, 22, "rgba(255,255,255,0.55)", 6)}${page(19, 15, 20, 25)}
    <path d="M29 22.5v10M24 27.5h10" stroke="${color}" stroke-width="3.6" stroke-linecap="round"/>`,
  split: `<path d="M12 11h9v26h-9q-2 0-2-2V13q0-2 2-2Z" fill="#fff"/>
    <path d="M27 11h4l7 7v17q0 2-2 2h-9Z" fill="#fff"/>
    <path d="M31 11v5q0 2 2 2h5Z" fill="rgba(0,0,0,0.14)"/>
    <path d="M24 8v32" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="2.5 4"/>`,
  organize: `${page(10, 9, 12, 14, "#fff", 4)}${page(26, 9, 12, 14, "#fff", 4)}${page(10, 26, 12, 14, "#fff", 4)}${page(26, 26, 12, 14, "rgba(255,255,255,0.55)", 4)}`,
  sign: `${page(11, 8, 26, 32)}
    <path d="M16 30c2.5-5 4.5-7.5 6-6.5s-1.5 6.5.5 6.6 3.4-4.7 5.2-4.4 0.6 3.7 2.4 3.8 2.1-1.3 3.1-1.8" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M16 35h16" stroke="${color}" stroke-width="2" stroke-linecap="round" opacity="0.45"/>`,
  imagesToPdf: `<rect x="8" y="9" width="24" height="20" rx="3.5" fill="rgba(255,255,255,0.55)"/>
    <rect x="15" y="17" width="25" height="22" rx="3.5" fill="#fff"/>
    <path d="M18 35l6-7 4 4.5 3-3 6 5.5Z" fill="${color}"/>
    <circle cx="33.5" cy="22.5" r="2.6" fill="${color}"/>`,
  pdfToImages: `${page(11, 8, 26, 32)}
    <path d="M15 34l6.5-8 4.5 5 3.5-3.5 5.5 6.5Z" fill="${color}"/>
    <circle cx="29" cy="20" r="3" fill="${color}"/>`,
  pageNumbers: `${page(11, 8, 26, 32)}
    <path d="M18 16h12M18 21h12M18 26h7" stroke="${color}" stroke-width="2.6" stroke-linecap="round" opacity="0.4"/>
    <rect x="19" y="30" width="10" height="7" rx="2" fill="${color}"/>
    <path d="M23.2 32.2l1.4-0.8v4" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
});

export function toolIcon(id, color) {
  return tile(color, glyph(color)[id]);
}

/** The tile for "All tools" in the sidebar. */
export function homeIcon() {
  return `<svg viewBox="0 0 48 48" class="icon" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#5C6370"/>
    <rect x="11" y="11" width="11" height="11" rx="3" fill="#fff"/><rect x="26" y="11" width="11" height="11" rx="3" fill="#fff"/>
    <rect x="11" y="26" width="11" height="11" rx="3" fill="#fff"/><rect x="26" y="26" width="11" height="11" rx="3" fill="rgba(255,255,255,0.55)"/></svg>`;
}

// Small line icons for buttons, drawn on a 20 × 20 grid.
const line = (d, extra = "") =>
  `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const ui = {
  plus: line(`<path d="M10 4v12M4 10h12"/>`),
  x: line(`<path d="M5 5l10 10M15 5L5 15"/>`),
  trash: line(`<path d="M4 6h12M8 6V4.5h4V6M6 6l.7 9.2a1.5 1.5 0 0 0 1.5 1.3h3.6a1.5 1.5 0 0 0 1.5-1.3L14 6"/>`),
  rotateLeft: line(`<path d="M4 4v4h4"/><path d="M4.6 8A6 6 0 1 1 5 13"/>`),
  rotateRight: line(`<path d="M16 4v4h-4"/><path d="M15.4 8A6 6 0 1 0 15 13"/>`),
  folder: line(`<path d="M3 6.5V15a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 17 15V8a1.5 1.5 0 0 0-1.5-1.5H10L8.5 4.5h-4A1.5 1.5 0 0 0 3 6v.5"/>`),
  check: line(`<path d="M4.5 10.5l3.5 3.5 7.5-8"/>`),
  left: line(`<path d="M12 4.5L6.5 10l5.5 5.5"/>`),
  right: line(`<path d="M8 4.5l5.5 5.5L8 15.5"/>`),
  pen: line(`<path d="M12.5 4.5l3 3L7 16H4v-3z"/>`),
  text: line(`<path d="M4.5 5h11M10 5v11"/>`),
  select: line(`<rect x="3.5" y="3.5" width="13" height="13" rx="3"/><path d="M7 10l2.2 2.2L13.5 8"/>`),
  lock: line(`<rect x="4.5" y="9" width="11" height="8" rx="2"/><path d="M7 9V7a3 3 0 0 1 6 0v2"/>`),
  download: line(`<path d="M10 3.5v9M6 9l4 4 4-4M4 16.5h12"/>`),
  sort: line(`<path d="M6 4v12M3.5 13.5L6 16l2.5-2.5M11 5h6M11 9h4.5M11 13h3"/>`),
};

const MM = 96 / 25.4; // CSS px per mm

/** Sheet sizes in CSS px. */
export const PAGE = {
  A4: { width: 210 * MM, height: 297 * MM },
  LETTER: { width: 8.5 * 96, height: 11 * 96 },
};

export const PAGE_SIZE_OPTIONS = [
  { value: "A4", label: "A4" },
  { value: "LETTER", label: "US Letter" },
];

/** Rough page count from the continuous preview height (browser layout ≈ WeasyPrint's). */
export function estimatePages(contentHeight, pageSize = "A4", marginMm = 16) {
  const page = PAGE[pageSize] ?? PAGE.A4;
  const usable = page.height - 2 * marginMm * MM;
  return Math.max(1, Math.ceil((contentHeight - 2 * marginMm * MM - 1) / usable));
}

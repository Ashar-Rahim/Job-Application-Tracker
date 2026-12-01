/** Compact page list: 1 … 4 5 [6] 7 8 … 20 */
export function pageWindow(page, total, radius = 1) {
  const pages = new Set([1, total]);
  for (let p = page - radius; p <= page + radius; p++) if (p >= 1 && p <= total) pages.add(p);
  const sorted = [...pages].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

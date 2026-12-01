// Immutable list helpers for the resume section editors.
export const setAt = (list, i, value) => list.map((x, j) => (j === i ? value : x));
export const patchAt = (list, i, patch) => list.map((x, j) => (j === i ? { ...x, ...patch } : x));
export const removeAt = (list, i) => list.filter((_, j) => j !== i);
export const insertAt = (list, i, value) => [...list.slice(0, i), value, ...list.slice(i)];
export function move(list, from, to) {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

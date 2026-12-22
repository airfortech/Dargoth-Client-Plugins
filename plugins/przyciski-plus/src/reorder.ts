export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const out = list.slice();
  if (out.length === 0) return out;
  const clamp = (i: number) => Math.min(out.length - 1, Math.max(0, i));
  const f = clamp(from);
  const t = clamp(to);
  const [item] = out.splice(f, 1);
  out.splice(t, 0, item);
  return out;
}

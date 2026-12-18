/**
 * `?debug=1&poziom=N` → start at level N. Without debug=1 the query is ignored.
 * Returns null when not active.
 */
export function debugStartLevel(search: string): number | null {
  const params = new URLSearchParams(search);
  if (params.get('debug') !== '1') return null;
  const raw = params.get('poziom');
  if (raw === null || raw === '') return null;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.floor(n);
}

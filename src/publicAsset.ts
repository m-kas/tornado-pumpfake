/** Public file URL, including the Vite base path. */
export function publicAsset(path: string): string {
  const base = import.meta.env.BASE_URL;
  return `${base}${path.replace(/^\//, '')}`;
}

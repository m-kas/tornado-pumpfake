/**
 * Rules fingerprint. Vite injects the content hash through `define`.
 * Locally and in tests the value is `dev`.
 */
export function rulesVersion(): string {
  return typeof __RULES_VERSION__ === 'string' && __RULES_VERSION__.length > 0
    ? __RULES_VERSION__
    : 'dev';
}

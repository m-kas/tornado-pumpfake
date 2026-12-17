/** Build id from `git rev-parse --short HEAD`, replaced at bundle time. */
export function appVersion(): string {
  return __APP_VERSION__;
}

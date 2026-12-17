import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

function gitShortSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(gitShortSha()),
  },
  base: '/tornado-pumpfake/',
  server: {
    // With a non-root base, open the repo path so assets resolve locally.
    open: '/tornado-pumpfake/',
  },
});

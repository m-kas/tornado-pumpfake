import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import { THEME_COLOR, webManifest } from './src/data/webManifest';
import { rulesHash } from './tools/rules-hash.mjs';

function teamChrome(): Plugin {
  const manifest = JSON.stringify(webManifest());
  let base = '/';
  return {
    name: 'team-chrome',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const themed = html.replaceAll('__THEME_COLOR__', THEME_COLOR);
        const manifestHref = `${base}manifest.webmanifest`;
        return themed.replaceAll('href="/manifest.webmanifest"', `href="${manifestHref}"`);
      },
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.webmanifest',
        source: manifest,
      });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        if (!url.endsWith('/manifest.webmanifest')) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/manifest+json');
        res.end(manifest);
      });
    },
  };
}

function gitShortSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

export default defineConfig(({ command }) => ({
  plugins: [teamChrome()],
  define: {
    __APP_VERSION__: JSON.stringify(gitShortSha()),
    // Production build gets the content hash; local `vite` stays `dev`.
    __RULES_VERSION__: JSON.stringify(command === 'build' ? rulesHash() : 'dev'),
  },
  base: '/tornado-pumpfake/',
  build: {
    chunkSizeWarningLimit: 2000,
  },
  server: {
    // With a non-root base, open the repo path so assets resolve locally.
    open: '/tornado-pumpfake/',
  },
}));

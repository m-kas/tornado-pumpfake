import { defineConfig } from 'vite';

export default defineConfig({
  base: '/tornado-pumpfake/',
  server: {
    // With a non-root base, open the repo path so assets resolve locally.
    open: '/tornado-pumpfake/',
  },
});

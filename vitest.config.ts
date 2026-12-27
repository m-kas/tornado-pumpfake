import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: {
    __RULES_VERSION__: JSON.stringify('dev'),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'packages/modules/*',
      'packages/infrastructure/geocoding',
      'packages/testing',
      'apps/*',
    ],
    fileParallelism: false,
  },
});

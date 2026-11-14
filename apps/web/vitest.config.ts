import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
      '@salon/ui': path.resolve(rootDir, '../../packages/ui/src/index.ts'),
      '@salon/design-tokens': path.resolve(rootDir, '../../packages/design-tokens/src/index.ts'),
      '@salon/api-client': path.resolve(rootDir, '../../packages/api-client/src/index.ts'),
      '@salon/frontend-config': path.resolve(
        rootDir,
        '../../packages/frontend-config/src/index.ts',
      ),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    fileParallelism: false,
  },
});

import { defineConfig } from 'vitest/config';

export interface VitestConfigOptions {
  include?: string[];
  testTimeout?: number;
}

export function createVitestConfig(options: VitestConfigOptions = {}) {
  const defaultTestDb =
    process.env.TEST_DATABASE_URL ||
    `postgres://salon_admin:super_secret_password_123@127.0.0.1:${process.env.POSTGRES_PORT || '5433'}/salon_test`;

  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = defaultTestDb;
  }
  if (!process.env.NODE_ENV) {
    process.env.NODE_ENV = 'test';
  }
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'super_secret_password_123abcdABC';
  }

  return defineConfig({
    test: {
      globals: true,
      environment: 'node',
      fileParallelism: false,
      // NOTE: single `*` (not `**`) — tests must live FLAT in `tests/` and `src/`.
      // Using `**` would let nested folders like `tests/unit/` or `tests/integration/`
      // silently run, which is the anti-pattern we forbid. Keep it flat.
      include: options.include || ['tests/*.test.ts', 'src/*.test.ts'],
      testTimeout: options.testTimeout || 10000,
      env: {
        NODE_ENV: 'test',
        JWT_SECRET: process.env.JWT_SECRET,
        DATABASE_URL: defaultTestDb,
      },
    },
  });
}

/**
 * @fileoverview Configuration module
 *
 * This is the heart of the package.
 *
 * @responsibilities
 * - Read raw environment variables
 * - Validate them
 * - Transform them into useful types
 * - Freeze the resulting object
 * - Export it
 *
 * @example
 * config.server.port returns a number, not a string.
 */

import { z } from 'zod';

export type StorageDriver = 'local' | 's3' | 'memory';

export function resolveStorageDriver(data: {
  NODE_ENV: 'development' | 'test' | 'production';
  STORAGE_DRIVER?: StorageDriver | undefined;
}): StorageDriver {
  return (
    data.STORAGE_DRIVER ??
    (data.NODE_ENV === 'test' ? 'memory' : data.NODE_ENV === 'production' ? 's3' : 'local')
  );
}

export const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),

    APP_NAME: z.string().min(1).default('Salon-Project'),

    HOST: z.string().default('0.0.0.0'),

    PORT: z.coerce.number().int().min(1).max(65535).default(3000), // <-- default port is 3000 while validation

    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long.'),

    DATABASE_URL: z.url({
      protocol: /^postgres(?:ql)?$/,
    }),

    BREVO_SENDER_NAME: z.string().optional().default('Salon Platform'),

    BREVO_SENDER_EMAIL: z.email().optional(),

    GEOAPIFY_API_KEY: z.string().trim().optional(),
    BREVO_API_KEY: z.string().optional(),

    FRONTEND_URL: z.url().default('http://localhost:3001'),

    // --- Marketplace Config ---
    MARKETPLACE_CORS_ORIGINS: z
      .string()
      .min(1)
      .default('http://localhost:3001')
      .transform((str) => str.split(',').map((s) => s.trim())),

    MARKETPLACE_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
    MARKETPLACE_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),

    // --- Reverse proxy ---
    // Number of trusted reverse-proxy hops in front of the API (0 = none, local dev).
    // Needed for correct client IPs; trusting the whole X-Forwarded-For chain would let
    // clients spoof their IP and bypass rate limiting. See ADR-013.
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),

    // --- Media & Object Storage Config (ADR-020) ---
    STORAGE_DRIVER: z.enum(['local', 's3', 'memory']).optional(),
    STORAGE_LOCAL_DIR: z.string().trim().min(1).default('.local-uploads'),
    STORAGE_PUBLIC_BASE_URL: z.url().optional(),
    STORAGE_REGION: z.string().trim().min(1).default('auto'),
    STORAGE_ENDPOINT: z.url().optional(),
    STORAGE_BUCKET: z.string().trim().min(1).optional(),
    STORAGE_ACCESS_KEY_ID: z.string().trim().min(1).optional(),
    STORAGE_SECRET_ACCESS_KEY: z.string().trim().min(1).optional(),
    MEDIA_MAX_FILE_SIZE_BYTES: z.coerce
      .number()
      .int()
      .min(1)
      .max(25 * 1024 * 1024)
      .default(5 * 1024 * 1024),
  })
  .superRefine((data, ctx) => {
    const effectiveDriver = resolveStorageDriver(data);

    if (data.NODE_ENV === 'production' && effectiveDriver !== 's3') {
      ctx.addIssue({
        code: 'custom',
        path: ['STORAGE_DRIVER'],
        message:
          'STORAGE_DRIVER must be "s3" in production (local and memory storage are forbidden).',
      });
    }

    if (effectiveDriver === 's3') {
      const requiredS3Fields = [
        'STORAGE_ENDPOINT',
        'STORAGE_BUCKET',
        'STORAGE_ACCESS_KEY_ID',
        'STORAGE_SECRET_ACCESS_KEY',
        'STORAGE_PUBLIC_BASE_URL',
      ] as const;

      for (const field of requiredS3Fields) {
        if (!data[field]) {
          ctx.addIssue({
            code: 'custom',
            path: [field],
            message: `${field} is required when storage driver is "s3".`,
          });
        }
      }
    }
  });

export type Environment = z.infer<typeof environmentSchema>;

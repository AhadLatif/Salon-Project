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

// import "dotenv"
import { prettifyError } from 'zod';

import { environmentSchema, resolveStorageDriver } from './schema.js';

// first parse compelete env file via zod
const parsed = environmentSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment configuration.');
  console.error(prettifyError(parsed.error));

  process.exitCode = 1;
  throw new Error('Application startup aborted.');
}

const storageDriver = resolveStorageDriver(parsed.data);
const storagePublicBaseUrl =
  parsed.data.STORAGE_PUBLIC_BASE_URL ??
  (storageDriver === 'memory'
    ? 'http://memory.local/uploads'
    : `http://localhost:${parsed.data.PORT}/uploads`);

// lock the configuration object by freeze() so it cannot be modified at runtime

export const config = Object.freeze({
  // ** Instead of exposing flat properties, expose logical groups.
  server: Object.freeze({
    host: parsed.data.HOST,
    port: parsed.data.PORT,
  }),

  app: Object.freeze({
    name: parsed.data.APP_NAME,
    environment: parsed.data.NODE_ENV,
    frontendUrl: parsed.data.FRONTEND_URL,
    // Reverse-proxy hops in front of the API (0 = none). Used by `app.set('trust proxy', …)`
    // so rate limiting keys on the real client IP.
    trustProxyHops: parsed.data.TRUST_PROXY_HOPS,
  }),
  secret: Object.freeze({
    jwt: parsed.data.JWT_SECRET,
  }),

  logging: Object.freeze({
    level: parsed.data.LOG_LEVEL,
  }),
  database: Object.freeze({
    url: parsed.data.DATABASE_URL,
  }),

  marketplace: Object.freeze({
    corsOrigins: parsed.data.MARKETPLACE_CORS_ORIGINS,
    rateLimit: Object.freeze({
      max: parsed.data.MARKETPLACE_RATE_LIMIT_MAX,
      windowMs: parsed.data.MARKETPLACE_RATE_LIMIT_WINDOW_MS,
    }),
  }),
  geocoding: Object.freeze({ apiKey: parsed.data.GEOAPIFY_API_KEY }),
  brevo: Object.freeze({
    apiKey: parsed.data.BREVO_API_KEY,
    email: parsed.data.BREVO_SENDER_EMAIL,
    name: parsed.data.BREVO_SENDER_NAME,
  }),
  storage: Object.freeze({
    driver: storageDriver,
    localDir: parsed.data.STORAGE_LOCAL_DIR,
    publicBaseUrl: storagePublicBaseUrl,
    maxFileSizeBytes: parsed.data.MEDIA_MAX_FILE_SIZE_BYTES,
    s3: Object.freeze({
      region: parsed.data.STORAGE_REGION,
      endpoint: parsed.data.STORAGE_ENDPOINT,
      bucket: parsed.data.STORAGE_BUCKET,
      accessKeyId: parsed.data.STORAGE_ACCESS_KEY_ID,
      secretAccessKey: parsed.data.STORAGE_SECRET_ACCESS_KEY,
    }),
  }),
});

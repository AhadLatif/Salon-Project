import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from '@salon/validation';
import {
  deleteMediaResponseSchema,
  listMediaQuerySchema,
  mediaBusinessParamsSchema,
  mediaFileResponseSchema,
  mediaIdParamsSchema,
} from '../dtos/media.schema.js';

export const mediaOpenApiRegistry = new OpenAPIRegistry();

const tenantHeadersSchema = z.object({
  'x-business-id': z.uuid(),
});

const uploadMediaFormSchema = z.object({
  file: z.string().openapi({
    format: 'binary',
    description: 'JPEG, PNG, or WebP image file (validated by binary magic bytes).',
  }),
});

function successEnvelope(data: z.ZodType, meta: z.ZodType = z.object({})) {
  return {
    description: 'Success',
    content: {
      'application/json': {
        schema: z.object({
          success: z.literal(true),
          data,
          error: z.null(),
          meta,
        }),
      },
    },
  };
}

const baseMediaPath = '/api/v1/businesses/{businessId}/media';
const mediaItemPath = `${baseMediaPath}/{mediaId}`;

mediaOpenApiRegistry.registerPath({
  method: 'post',
  path: baseMediaPath,
  tags: ['Media'],
  summary: 'Upload a tenant media image asset (JPEG, PNG, or WebP)',
  security: [{ bearerAuth: [] }],
  request: {
    params: mediaBusinessParamsSchema,
    headers: tenantHeadersSchema,
    body: {
      required: true,
      content: {
        'multipart/form-data': {
          schema: uploadMediaFormSchema,
        },
      },
    },
  },
  responses: {
    201: successEnvelope(z.object({ media: mediaFileResponseSchema })),
    400: { description: 'Missing, oversized, unsupported, or invalid image file' },
    401: { description: 'Authentication required' },
    403: { description: 'Insufficient permissions or tenant mismatch' },
    429: { description: 'Upload rate limit exceeded' },
    503: { description: 'Object storage temporarily unavailable' },
  },
});

mediaOpenApiRegistry.registerPath({
  method: 'get',
  path: baseMediaPath,
  tags: ['Media'],
  summary: 'List tenant media assets (defaults to available assets, newest first)',
  security: [{ bearerAuth: [] }],
  request: {
    params: mediaBusinessParamsSchema,
    headers: tenantHeadersSchema,
    query: listMediaQuerySchema,
  },
  responses: {
    200: successEnvelope(
      z.array(mediaFileResponseSchema),
      z.object({
        total: z.number().int().nonnegative(),
        limit: z.number().int().positive(),
        offset: z.number().int().nonnegative(),
      }),
    ),
    400: { description: 'Invalid query parameters' },
    401: { description: 'Authentication required' },
    403: { description: 'Insufficient permissions or tenant mismatch' },
  },
});

mediaOpenApiRegistry.registerPath({
  method: 'get',
  path: mediaItemPath,
  tags: ['Media'],
  summary: 'Get a single tenant media asset by ID',
  security: [{ bearerAuth: [] }],
  request: {
    params: mediaIdParamsSchema,
    headers: tenantHeadersSchema,
  },
  responses: {
    200: successEnvelope(z.object({ media: mediaFileResponseSchema })),
    400: { description: 'Invalid media or business identifier' },
    401: { description: 'Authentication required' },
    403: { description: 'Insufficient permissions or tenant mismatch' },
    404: { description: 'Media file not found' },
  },
});

mediaOpenApiRegistry.registerPath({
  method: 'delete',
  path: mediaItemPath,
  tags: ['Media'],
  summary: 'Delete an unreferenced tenant media asset',
  security: [{ bearerAuth: [] }],
  request: {
    params: mediaIdParamsSchema,
    headers: tenantHeadersSchema,
  },
  responses: {
    200: successEnvelope(deleteMediaResponseSchema),
    400: { description: 'Invalid media or business identifier' },
    401: { description: 'Authentication required' },
    403: { description: 'Insufficient permissions or tenant mismatch' },
    404: { description: 'Media file not found' },
    409: { description: 'Media file is currently referenced and must be detached first' },
  },
});

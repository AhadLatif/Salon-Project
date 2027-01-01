import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from '@salon/validation';
import {
  addressSuggestionSchema,
  addressSuggestionsQuery,
  branchLocationAddressSchema,
  branchLocationLookupBody,
} from '../dtos/address-suggestions.schema.js';
import {
  attachBranchMediaSchema,
  branchMediaResponseSchema,
  detachBranchMediaResponseSchema,
  reorderBranchMediaSchema,
} from '../dtos/branch-media.schema.js';
import { createBranchSchema, openingHourSchema } from '../dtos/create-branch.schema.js';
import { updateBranchSchema } from '../dtos/update-branch.schema.js';
import { updateBranchHoursSchema } from '../dtos/update-branch-hours.schema.js';

export const branchOpenApiRegistry = new OpenAPIRegistry();

branchOpenApiRegistry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
});

const errorDetailsSchema = z.record(z.string(), z.string());
const errorSchema = z.object({
  code: z.string().openapi({ example: 'VALIDATION_ERROR' }),
  message: z.string().openapi({ example: 'Invalid branch data' }),
  details: errorDetailsSchema,
});
const successEnvelopeSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
    meta: z.object({}),
  });
const failureEnvelopeSchema = z.object({
  success: z.literal(false),
  error: errorSchema,
  data: z.null(),
  meta: z.object({}),
});

const branchResponseSchema = z
  .object({
    id: z.string().uuid(),
    businessId: z.string().uuid(),
    name: z.string(),
    phoneNumber: z.string().nullable(),
    email: z.string().nullable(),
    timezone: z.string(),
    currency: z.string(),
    addressLine1: z.string(),
    addressLine2: z.string().nullable(),
    city: z.string(),
    state: z.string().nullable(),
    postalCode: z.string().nullable(),
    countryCode: z.string(),
    latitude: z.string().nullable(),
    longitude: z.string().nullable(),
    status: z.enum(['active', 'inactive', 'archived']),
    isPublished: z.boolean().openapi({ example: false }),
    openingHours: z.array(openingHourSchema),
    createdAt: z.date(),
    updatedAt: z.date(),
  })
  .openapi('Branch');

for (const scope of ['/api/v1/businesses/{businessId}/branches', '/api/v1/onboarding/location']) {
  const businessParams = scope.includes('{businessId}')
    ? { params: z.object({ businessId: z.uuid() }) }
    : {};
  branchOpenApiRegistry.registerPath({
    method: 'get',
    path: `${scope}/address-suggestions`,
    summary: 'Suggest addresses for branch creation or editing',
    tags: ['Branch'],
    security: [{ bearerAuth: [] }],
    request: { ...businessParams, query: addressSuggestionsQuery },
    responses: {
      200: {
        description: 'Matching addresses',
        content: {
          'application/json': {
            schema: successEnvelopeSchema(
              z.object({ suggestions: z.array(addressSuggestionSchema) }),
            ).extend({ error: z.null() }),
          },
        },
      },
      400: { description: 'Invalid search parameters' },
      401: { description: 'Authentication required' },
      ...('params' in businessParams
        ? { 403: { description: 'Branch create or update permission required' } }
        : {}),
      429: { description: 'Address lookup rate limit reached' },
      503: { description: 'Address lookup unavailable' },
    },
  });

  branchOpenApiRegistry.registerPath({
    method: 'post',
    path: `${scope}/address-from-location`,
    summary: 'Find a street address near a branch location',
    tags: ['Branch'],
    security: [{ bearerAuth: [] }],
    request: {
      ...businessParams,
      body: { content: { 'application/json': { schema: branchLocationLookupBody } } },
    },
    responses: {
      200: {
        description: 'Suggested address or no nearby street match',
        content: {
          'application/json': {
            schema: successEnvelopeSchema(
              z.object({ address: branchLocationAddressSchema.nullable() }),
            ).extend({ error: z.null() }),
          },
        },
      },
      400: { description: 'Invalid location' },
      401: { description: 'Authentication required' },
      ...('params' in businessParams
        ? { 403: { description: 'Branch create or update permission required' } }
        : {}),
      429: { description: 'Address lookup rate limit reached' },
      503: { description: 'Address lookup unavailable' },
    },
  });
}

// GET /api/v1/businesses/{id}/branches
branchOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/businesses/{id}/branches',
  summary: 'Get all branches for a business',
  description: 'Retrieves all branches and their opening hours for the specified business tenant.',
  tags: ['Branch'],
  request: {
    params: z.object({
      id: z.string().uuid().openapi({ example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' }),
    }),
  },
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Branches retrieved successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(z.object({ branches: z.array(branchResponseSchema) })),
        },
      },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

// GET /api/v1/businesses/{id}/branches/{branchId}
branchOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/businesses/{id}/branches/{branchId}',
  summary: 'Get branch by ID',
  tags: ['Branch'],
  request: {
    params: z.object({
      id: z.string().uuid(),
      branchId: z.string().uuid(),
    }),
  },
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Branch retrieved successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(z.object({ branch: branchResponseSchema })),
        },
      },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Not Found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

// POST /api/v1/businesses/{id}/branches
branchOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/businesses/{id}/branches',
  summary: 'Create a new branch',
  description: 'Creates a new branch including its mandatory weekly opening hours.',
  tags: ['Branch'],
  request: {
    params: z.object({ id: z.string().uuid() }),
    body: { content: { 'application/json': { schema: createBranchSchema } } },
  },
  security: [{ bearerAuth: [] }],
  responses: {
    201: {
      description: 'Branch created successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(z.object({ branch: branchResponseSchema })),
        },
      },
    },
    400: {
      description: 'Validation Error',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

// PATCH /api/v1/businesses/{id}/branches/{branchId}
branchOpenApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/businesses/{id}/branches/{branchId}',
  summary: 'Update branch details',
  tags: ['Branch'],
  request: {
    params: z.object({ id: z.string().uuid(), branchId: z.string().uuid() }),
    body: { content: { 'application/json': { schema: updateBranchSchema } } },
  },
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Branch updated successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(z.object({ branch: branchResponseSchema })),
        },
      },
    },
    400: {
      description: 'Validation Error',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Not Found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

// PUT /api/v1/businesses/{id}/branches/{branchId}/hours
branchOpenApiRegistry.registerPath({
  method: 'put',
  path: '/api/v1/businesses/{id}/branches/{branchId}/hours',
  summary: 'Update branch opening hours',
  description: 'Completely replaces the branch opening hours matrix.',
  tags: ['Branch'],
  request: {
    params: z.object({ id: z.string().uuid(), branchId: z.string().uuid() }),
    body: { content: { 'application/json': { schema: updateBranchHoursSchema } } },
  },
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Hours updated successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(z.object({ branch: branchResponseSchema })),
        },
      },
    },
    400: {
      description: 'Validation Error',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Not Found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

// DELETE /api/v1/businesses/{id}/branches/{branchId}
branchOpenApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/businesses/{id}/branches/{branchId}',
  summary: 'Delete a branch',
  tags: ['Branch'],
  request: {
    params: z.object({ id: z.string().uuid(), branchId: z.string().uuid() }),
  },
  security: [{ bearerAuth: [] }],
  responses: {
    204: {
      description: 'Branch deleted successfully',
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Not Found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    409: {
      description: 'Conflict — branch has active or upcoming appointments',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

const branchMediaBasePath = '/api/v1/businesses/{businessId}/branches/{branchId}/media';

branchOpenApiRegistry.registerPath({
  method: 'get',
  path: branchMediaBasePath,
  summary: 'List branch cover and gallery media',
  tags: ['Branch'],
  request: {
    params: z.object({ businessId: z.uuid(), branchId: z.uuid() }),
  },
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Branch media retrieved successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(
            z.object({ media: z.array(branchMediaResponseSchema) }),
          ).extend({
            error: z.null(),
            meta: z.object({ total: z.number().int().nonnegative() }),
          }),
        },
      },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Branch not found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

branchOpenApiRegistry.registerPath({
  method: 'post',
  path: branchMediaBasePath,
  summary: 'Attach a tenant media asset to a branch gallery',
  tags: ['Branch'],
  request: {
    params: z.object({ businessId: z.uuid(), branchId: z.uuid() }),
    body: { content: { 'application/json': { schema: attachBranchMediaSchema } } },
  },
  security: [{ bearerAuth: [] }],
  responses: {
    201: {
      description: 'Media attached to branch successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(z.object({ media: branchMediaResponseSchema })).extend({
            error: z.null(),
          }),
        },
      },
    },
    400: {
      description: 'Validation Error',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Branch or media file not found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    409: {
      description: 'Conflict — gallery limit reached or media already attached',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

branchOpenApiRegistry.registerPath({
  method: 'patch',
  path: `${branchMediaBasePath}/order`,
  summary: 'Reorder branch gallery media and set primary cover image',
  tags: ['Branch'],
  request: {
    params: z.object({ businessId: z.uuid(), branchId: z.uuid() }),
    body: { content: { 'application/json': { schema: reorderBranchMediaSchema } } },
  },
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Branch media order updated successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(
            z.object({ media: z.array(branchMediaResponseSchema) }),
          ).extend({
            error: z.null(),
            meta: z.object({ total: z.number().int().nonnegative() }),
          }),
        },
      },
    },
    400: {
      description: 'Validation Error',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Branch or attached media file not found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

branchOpenApiRegistry.registerPath({
  method: 'delete',
  path: `${branchMediaBasePath}/{mediaFileId}`,
  summary: 'Detach a media asset from a branch gallery',
  tags: ['Branch'],
  request: {
    params: z.object({ businessId: z.uuid(), branchId: z.uuid(), mediaFileId: z.uuid() }),
  },
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Media detached from branch successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(detachBranchMediaResponseSchema).extend({
            error: z.null(),
          }),
        },
      },
    },
    401: {
      description: 'Unauthorized',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Forbidden',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Branch or media attachment not found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

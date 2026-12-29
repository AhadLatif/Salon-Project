import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from '@salon/validation';
import { createBusinessSchema } from '../dtos/create-business.schema.js';
import { updateBusinessSchema } from '../dtos/update-business.schema.js';

export const businessOpenApiRegistry = new OpenAPIRegistry();

const errorDetailsSchema = z.record(z.string(), z.string());
const errorSchema = z.object({
  code: z.string().openapi({ example: 'VALIDATION_ERROR' }),
  message: z.string().openapi({ example: 'Invalid business data' }),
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

const businessResponseSchema = z.object({
  business: z.object({
    id: z.string().uuid().openapi({ example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' }),
    slug: z.string().openapi({ example: 'johns-barbershop' }),
    name: z.string().openapi({ example: "John's Barbershop" }),
    description: z.string().nullable().openapi({ example: 'Best cuts in town' }),
    email: z.string().email().openapi({ example: 'hello@johns-barbershop.com' }),
    phoneNumber: z.string().openapi({ example: '+1234567890' }),
    status: z.string().openapi({ example: 'pending' }),
    isPublished: z.boolean().openapi({ example: false }),
    socialLinks: z.record(z.string(), z.string()).nullable(),
    verifiedAt: z.date().nullable(),
    createdAt: z.date(),
    updatedAt: z.date(),
  }),
});

businessOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/businesses/me',
  summary: 'List businesses the caller belongs to',
  description:
    'Returns every business tenant where the authenticated user is a member (owner, manager, staff…).',
  tags: ['Business'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Member businesses retrieved successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(
            z.object({
              businesses: z.array(businessResponseSchema.shape.business),
            }),
          ).extend({
            meta: z.object({ total: z.number().int() }),
          }),
        },
      },
    },
    401: {
      description: 'Unauthorized (missing or invalid access token)',
      content: {
        'application/json': {
          schema: failureEnvelopeSchema,
        },
      },
    },
  },
});

businessOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/businesses',
  summary: 'Create a new business',
  description: 'Creates a new business with the authenticated user as Owner.',
  tags: ['Business'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: createBusinessSchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Business successfully created',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(businessResponseSchema),
        },
      },
    },
    400: {
      description: 'Validation Error',
      content: {
        'application/json': {
          schema: failureEnvelopeSchema,
        },
      },
    },
    409: {
      description: 'Conflict Error (slug already exists)',
      content: {
        'application/json': {
          schema: failureEnvelopeSchema,
        },
      },
    },
    401: {
      description: 'Unauthorized (missing or invalid access token)',
      content: {
        'application/json': {
          schema: failureEnvelopeSchema,
        },
      },
    },
  },
});

businessOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/businesses/{businessId}',
  summary: 'Get business details by ID',
  description: 'Returns details of a specific business tenant.',
  tags: ['Business'],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      businessId: z.string().uuid().openapi({ example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' }),
    }),
  },
  responses: {
    200: {
      description: 'Business retrieved successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(businessResponseSchema),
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
      description: 'Business not found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

businessOpenApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/businesses/{businessId}',
  summary: 'Update business profile',
  description: 'Updates general profile details of a business tenant.',
  tags: ['Business'],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({
      businessId: z.string().uuid().openapi({ example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' }),
    }),
    body: {
      content: {
        'application/json': {
          schema: updateBusinessSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Business updated successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(businessResponseSchema),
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
      description: 'Business not found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

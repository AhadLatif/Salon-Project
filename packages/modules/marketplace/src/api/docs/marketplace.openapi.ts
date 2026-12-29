import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from '@salon/validation';
import { marketplaceCitySchema } from '../dtos/marketplace-city.schema.js';
import { marketplacePlaceQuery, marketplacePlaceSchema } from '../dtos/marketplace-place.schema.js';
import { publicBusinessProfileSchema } from '../dtos/public-business.schema.js';
import { searchItemSchema } from '../dtos/search-marketplace.schema.js';

export const marketplaceOpenApiRegistry = new OpenAPIRegistry();

const errorSchema = z.object({
  code: z.string().openapi({ example: 'TOO_MANY_REQUESTS' }),
  message: z.string().openapi({ example: 'Too many requests' }),
  details: z.record(z.string(), z.string()).optional(),
});

const successEnvelopeSchema = <T extends z.ZodTypeAny>(
  dataSchema: T,
  metaSchema: z.ZodTypeAny = z.object({}),
) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
    error: z.null().optional(),
    meta: metaSchema,
  });

const failureEnvelopeSchema = z.object({
  success: z.literal(false),
  error: errorSchema,
  meta: z.object({}),
});

marketplaceOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/starting-city',
  summary: 'Suggest a starting city from the visitor network',
  tags: ['Marketplace (public)'],
  security: [],
  responses: {
    200: {
      description: 'Approximate supported city, or null if unavailable',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(
            z.object({
              city: z.object({ id: z.string(), name: z.string() }).nullable(),
            }),
          ),
        },
      },
    },
    429: { description: 'Lookup budget reached' },
  },
});

marketplaceOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/place-suggestions',
  summary: 'Suggest areas and landmarks for marketplace search',
  tags: ['Marketplace (public)'],
  security: [],
  request: { query: marketplacePlaceQuery },
  responses: {
    200: {
      description: 'Matching places',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(z.object({ suggestions: z.array(marketplacePlaceSchema) })),
        },
      },
    },
    400: {
      description: 'Invalid search term or city',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    429: {
      description: 'Lookup limit reached',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    503: {
      description: 'Place suggestions unavailable',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

marketplaceOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/ping',
  summary: 'Marketplace public ping',
  description: 'Anonymous ping endpoint to test marketplace ingress and optional auth.',
  tags: ['Marketplace (public)'],
  security: [], // Public endpoint: no auth required
  responses: {
    200: {
      description: 'Successful ping',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(
            z.object({
              message: z.string().openapi({ example: 'Pong! Welcome anonymous guest' }),
            }),
          ),
        },
      },
    },
    429: {
      description: 'Too many requests',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

marketplaceOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/businesses/{slug}',
  summary: 'Get public business profile',
  description: 'Fetches the public profile of a salon, including active branches, by its URL slug.',
  tags: ['Marketplace (public)'],
  security: [],
  request: {
    params: z.object({
      slug: z
        .string()
        .openapi({ description: 'The unique slug of the business', example: 'fancy-cuts' }),
    }),
  },
  responses: {
    200: {
      description: 'Business profile successfully retrieved',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(publicBusinessProfileSchema),
        },
      },
    },
    400: {
      description: 'Invalid business slug format',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Salon not found',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    429: {
      description: 'Too many requests',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});
marketplaceOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/businesses',
  summary: 'List public businesses',
  description: 'Fetches a paginated list of all active, published salons.',
  tags: ['Marketplace (public)'],
  security: [],
  request: {
    query: z.object({
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(50)
        .default(20)
        .openapi({ description: 'Max items per page (hard cap 50)' }),
      offset: z.coerce
        .number()
        .int()
        .min(0)
        .max(10000)
        .default(0)
        .openapi({ description: 'Number of items to skip (hard cap 10000)' }),
    }),
  },
  responses: {
    200: {
      description: 'Paginated list of businesses',
      content: {
        'application/json': {
          // Response conforms to the platform's standard collection envelope where `data` holds
          // the array of matching business profiles and `meta` conveys pagination counters.
          schema: successEnvelopeSchema(
            z.array(publicBusinessProfileSchema),
            z.object({
              total: z.number().int().min(0).openapi({ description: 'Total published businesses' }),
              limit: z
                .number()
                .int()
                .min(1)
                .openapi({ description: 'Max items per page (hard cap 50)' }),
              offset: z.number().int().min(0).openapi({ description: 'Number of items skipped' }),
            }),
          ),
        },
      },
    },
    400: {
      description: 'Invalid pagination parameters',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    429: {
      description: 'Too many requests',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

marketplaceOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/search',
  summary: 'Search public salons',
  description:
    'Geo-radius or bounded map search combined with trigram text and city filters. ' +
    'Only active, published businesses and branches are returned.',
  tags: ['Marketplace (public)'],
  security: [],
  request: {
    query: z.object({
      west: z.coerce.number().min(-180).max(180).optional(),
      south: z.coerce.number().min(-90).max(90).optional(),
      east: z.coerce.number().min(-180).max(180).optional(),
      north: z.coerce.number().min(-90).max(90).optional(),
      lat: z.coerce
        .number()
        .min(-90)
        .max(90)
        .optional()
        .openapi({ description: 'Search origin latitude (requires lng)' }),
      lng: z.coerce
        .number()
        .min(-180)
        .max(180)
        .optional()
        .openapi({ description: 'Search origin longitude (requires lat)' }),
      radius: z.coerce
        .number()
        .int()
        .min(100)
        .max(100000)
        .default(10000)
        .openapi({ description: 'Radius in metres (default 10 km); ignored without coordinates' }),
      q: z.string().trim().min(3).max(100).optional().openapi({
        description: 'Trigram text search on business and branch names (minimum 3 characters)',
      }),
      city: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .optional()
        .openapi({ description: 'Exact city filter' }),
      sort: z.enum(['distance', 'newest']).optional().openapi({
        description:
          "Sort order; 'distance' requires lat+lng. Defaults to distance when coordinates are present, else newest",
      }),
      page: z.coerce
        .number()
        .int()
        .min(1)
        .max(10)
        .default(1)
        .openapi({ description: 'Page number (maximum 10)' }),
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(50)
        .default(20)
        .openapi({ description: 'Items per page (hard cap 50)' }),
    }),
  },
  responses: {
    200: {
      description: 'Search results',
      content: {
        'application/json': {
          // Standard collection envelope: data contains items, meta conveys pagination counters.
          schema: successEnvelopeSchema(
            z.array(searchItemSchema),
            z.object({
              total: z.number().int().min(0).openapi({ description: 'Total matching branches' }),
              limit: z.number().int().min(1).openapi({ description: 'Items per page' }),
              offset: z.number().int().min(0).openapi({ description: 'Items skipped' }),
            }),
          ),
        },
      },
    },
    400: {
      description: 'Invalid search parameters',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    429: {
      description: 'Too many requests',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

marketplaceOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/public/businesses/{businessId}/services/{serviceId}/availability',
  summary: 'Check service availability slots',
  description:
    'Anonymous query for real-time available booking slots for a service at a branch on a given date.',
  tags: ['Marketplace (public)'],
  security: [],
  request: {
    params: z.object({
      businessId: z.string().uuid().openapi({ description: 'Target business ID' }),
      serviceId: z.string().uuid().openapi({ description: 'Target service ID' }),
    }),
    query: z.object({
      branchId: z.string().uuid().openapi({ description: 'Target branch ID' }),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .openapi({ description: 'Date in YYYY-MM-DD' }),
      staffMemberId: z
        .string()
        .uuid()
        .optional()
        .openapi({ description: 'Optional specific staff member ID' }),
      additionalServiceIds: z.string().max(147).optional().openapi({
        description: 'Up to four additional service IDs, comma-separated in booking order.',
      }),
    }),
  },
  responses: {
    200: {
      description: 'Available slots',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(
            z.object({
              slots: z.array(
                z.object({
                  staffMemberId: z.string().uuid(),
                  startsAt: z.string().datetime(),
                  endsAt: z.string().datetime(),
                }),
              ),
            }),
            z.object({
              totalSlots: z.number().int().min(0),
              date: z.string(),
            }),
          ),
        },
      },
    },
    400: {
      description: 'Invalid query parameters',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Salon location not found or unavailable for public booking',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

marketplaceOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/marketplace/public/appointments',
  summary: 'Create public appointment',
  description:
    'Creates a pending appointment via marketplace channel with concurrency protection. Requires authentication.',
  tags: ['Marketplace (public)'],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            businessId: z.string().uuid().openapi({ description: 'Business ID' }),
            branchId: z.string().uuid().openapi({ description: 'Branch ID' }),
            customerFirstName: z.string().min(1).max(100),
            customerLastName: z.string().max(100).nullable().optional(),
            customerPhoneNumber: z.string().max(30).nullable().optional(),
            scheduledStartAt: z.string().datetime(),
            segments: z
              .array(
                z.object({
                  serviceId: z.string().uuid(),
                  staffMemberId: z.string().uuid(),
                  notes: z.string().max(1000).nullable().optional(),
                }),
              )
              .min(1)
              .max(5),
          }),
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Appointment created successfully',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(
            z.object({
              appointment: z.object({
                id: z.string().uuid(),
                businessId: z.string().uuid(),
                branchId: z.string().uuid(),
                businessCustomerId: z.string().uuid(),
                status: z.string(),
                bookingChannel: z.string(),
                scheduledStartAt: z.string().datetime(),
                scheduledEndAt: z.string().datetime(),
                createdAt: z.string().datetime(),
                updatedAt: z.string().datetime(),
              }),
            }),
          ),
        },
      },
    },
    400: {
      description: 'Validation error',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    401: {
      description: 'Unauthorized - authentication required',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    403: {
      description: 'Account email must be verified before linking an existing customer record',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    404: {
      description: 'Salon location not found or unavailable for public booking',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    409: {
      description: 'Slot conflict or double-booking',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
    429: {
      description: 'Pending booking cap or rate limit exceeded',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

marketplaceOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/public/appointments',
  summary: 'List authenticated client appointments',
  description:
    'Returns the authenticated marketplace client’s upcoming and past appointments ordered newest first.',
  tags: ['Marketplace (public)'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Client appointments list',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(
            z.object({
              appointments: z.array(
                z.object({
                  id: z.string().uuid(),
                  businessId: z.string().uuid(),
                  branchId: z.string().uuid(),
                  businessCustomerId: z.string().uuid().nullable(),
                  status: z.string(),
                  bookingChannel: z.string(),
                  scheduledStartAt: z.string().datetime(),
                  scheduledEndAt: z.string().datetime(),
                  createdAt: z.string().datetime(),
                  updatedAt: z.string().datetime(),
                  businessName: z.string(),
                  businessSlug: z.string(),
                  branchName: z.string(),
                  branchCity: z.string(),
                  branchAddressLine1: z.string(),
                }),
              ),
            }),
            z.object({ total: z.number().int() }),
          ),
        },
      },
    },
    401: {
      description: 'Unauthorized - authentication required',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

marketplaceOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/cities',
  summary: 'List supported marketplace destinations',
  tags: ['Marketplace (public)'],
  security: [],
  responses: {
    200: {
      description: 'Supported cities',
      content: {
        'application/json': {
          schema: successEnvelopeSchema(z.object({ cities: z.array(marketplaceCitySchema) })),
        },
      },
    },
    429: {
      description: 'Too many requests',
      content: { 'application/json': { schema: failureEnvelopeSchema } },
    },
  },
});

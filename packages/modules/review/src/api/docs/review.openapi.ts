import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from '@salon/validation';
import { reviewBranchParams, reviewPageQuery } from '../dtos/list-public-reviews.schema.js';
import {
  authorQuery,
  createReplySchema,
  editReplySchema,
  inboxQuery,
} from '../dtos/review-response.schema.js';
import { submitReviewSchema } from '../dtos/submit-review.schema.js';
export const reviewOpenApiRegistry = new OpenAPIRegistry();
const review = z.object({
  id: z.uuid(),
  businessId: z.uuid(),
  branchId: z.uuid(),
  appointmentId: z.uuid(),
  rating: z.number().int().min(1).max(5),
  title: z.string().nullable(),
  comment: z.string().nullable(),
  isAnonymous: z.boolean(),
  createdAt: z.iso.datetime(),
});
const responseSchema = z.object({
  id: z.uuid(),
  body: z.string(),
  visibility: z.enum(['public', 'private']),
  responderType: z.enum(['business', 'team_member']),
  responderName: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
const reviewContent = review
  .omit({ businessId: true, branchId: true, appointmentId: true })
  .extend({ authorName: z.string().nullable() });
reviewOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/reviews',
  tags: ['Reviews'],
  summary: 'Review your completed appointment within 30 days',
  security: [{ bearerAuth: [] }],
  request: {
    body: { required: true, content: { 'application/json': { schema: submitReviewSchema } } },
  },
  responses: {
    201: {
      description: 'Review created',
      content: {
        'application/json': {
          schema: z.object({
            success: z.literal(true),
            data: z.object({ review }),
            error: z.null(),
            meta: z.object({}),
          }),
        },
      },
    },
    400: { description: 'Invalid review input' },
    401: { description: 'Authentication required' },
    403: { description: 'Active member of this salon' },
    404: { description: 'Appointment unavailable' },
    409: { description: 'Incomplete, outside review window or already reviewed' },
  },
});

reviewOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/marketplace/public/businesses/{businessId}/branches/{branchId}/reviews',
  tags: ['Reviews'],
  summary: 'List visible branch reviews, newest first',
  request: { params: reviewBranchParams, query: reviewPageQuery },
  responses: {
    200: {
      description: 'Public reviews',
      content: {
        'application/json': {
          schema: z.object({
            success: z.literal(true),
            error: z.null(),
            data: z.array(
              reviewContent.extend({
                response: responseSchema.extend({ visibility: z.literal('public') }).optional(),
              }),
            ),
            meta: z.object({
              limit: z.number().int(),
              offset: z.number().int(),
              hasMore: z.boolean(),
            }),
          }),
        },
      },
    },
    400: { description: 'Invalid branch or pagination' },
    404: { description: 'Branch unavailable' },
    429: { description: 'Too many requests' },
  },
});

const salonPath = '/api/v1/businesses/{businessId}/reviews';
const repliesPath = `${salonPath}/{reviewId}/responses`;
const replyPath = `${repliesPath}/{responseId}`;
const tenantParams = z.object({ businessId: z.uuid() });
const parentParams = tenantParams.extend({ reviewId: z.uuid() });
const responseParams = parentParams.extend({ responseId: z.uuid() });
const tenantHeaders = z.object({ 'x-business-id': z.uuid(), 'x-branch-id': z.uuid().optional() });
const writeHeaders = tenantHeaders.required();
const protectedReview = { tags: ['Reviews'], security: [{ bearerAuth: [] }] };
const failures = {
  400: { description: 'Invalid request or missing context' },
  401: { description: 'Authentication required' },
  403: { description: 'Insufficient access' },
  404: { description: 'Review or response unavailable' },
};
const replyErrors = {
  ...failures,
  409: { description: 'Duplicate, stale response or unavailable recipient' },
};
function success(data: z.ZodType, meta: z.ZodType = z.object({})) {
  return {
    description: 'Success',
    content: {
      'application/json': {
        schema: z.object({ success: z.literal(true), data, error: z.null(), meta }),
      },
    },
  };
}
const replyResult = success(z.object({ response: responseSchema }));
reviewOpenApiRegistry.registerPath({
  ...protectedReview,
  method: 'get',
  path: salonPath,
  summary: 'List salon reviews and replies. Only owners may omit branch context.',
  request: { params: tenantParams, headers: tenantHeaders, query: inboxQuery },
  responses: {
    ...failures,
    200: success(
      z.array(
        reviewContent.extend({
          branchId: z.uuid(),
          isHidden: z.boolean(),
          response: responseSchema.nullable(),
        }),
      ),
      z.object({ limit: z.number().int(), offset: z.number().int(), hasMore: z.boolean() }),
    ),
  },
});
reviewOpenApiRegistry.registerPath({
  ...protectedReview,
  method: 'get',
  path: '/api/v1/reviews/{reviewId}/response',
  summary: 'Read a response as the original review author',
  request: { params: z.object({ reviewId: z.uuid() }), query: authorQuery },
  responses: {
    ...failures,
    200: success(z.object({ response: responseSchema, reviewHidden: z.boolean() })),
  },
});
reviewOpenApiRegistry.registerPath({
  ...protectedReview,
  method: 'post',
  path: repliesPath,
  summary: 'Reply as the salon or your active staff profile',
  request: {
    params: parentParams,
    headers: writeHeaders,
    body: { required: true, content: { 'application/json': { schema: createReplySchema } } },
  },
  responses: { ...replyErrors, 201: replyResult },
});
reviewOpenApiRegistry.registerPath({
  ...protectedReview,
  method: 'patch',
  path: replyPath,
  summary: 'Update reply text or visibility using the last observed updatedAt',
  request: {
    params: responseParams,
    headers: writeHeaders,
    body: { required: true, content: { 'application/json': { schema: editReplySchema } } },
  },
  responses: { ...replyErrors, 200: replyResult },
});
reviewOpenApiRegistry.registerPath({
  ...protectedReview,
  method: 'delete',
  path: replyPath,
  summary: 'Remove the salon response and retain the review',
  request: { params: responseParams, headers: writeHeaders },
  responses: { ...failures, 200: success(z.null()) },
});

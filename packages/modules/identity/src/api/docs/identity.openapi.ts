import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from '@salon/validation';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from '../cookies/refresh-cookie.js';
import { loginSchema, refreshTokenSchema } from '../dtos/auth.schema.js';
import { changePasswordSchema } from '../dtos/change-password.schema.js';
import { acceptInvitationSchema, inspectInvitationQuerySchema } from '../dtos/invitation.schema.js';
import { registerUserSchema } from '../dtos/register-user.schema.js';
import { updateProfileSchema } from '../dtos/update-profile.schema.js';

export const identityOpenApiRegistry = new OpenAPIRegistry();

// --- Shared Error Envelope (per coding guidelines: { success, error, meta }) ---
// error.details is ALWAYS a Record<string, string> (object), never an array.

const errorDetailsSchema = z.record(z.string(), z.string());
const errorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: errorDetailsSchema,
});
const envelopeSchema = z.object({
  success: z.boolean(),
  error: errorSchema.nullable(), // null on success, present on failure
  meta: z.object({}),
});

// Reusable failure variant of the envelope, so every documented error looks identical.
const errorResponseSchema = envelopeSchema.extend({
  success: z.literal(false),
  error: errorSchema.required(),
  data: z.null(),
});

// --- Shared Success Payload Pieces ---

const authUserSchema = z.object({
  id: z.uuid().openapi({ example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' }),
  email: z.email().openapi({ example: 'john.doe@example.com' }),
  firstName: z.string().openapi({ example: 'John' }),
  lastName: z.string().openapi({ example: 'Doe' }),
  fullName: z.string().openapi({ example: 'John Doe' }),
  phone: z.string().nullable().openapi({ example: '+447123456789' }),
  avatarUrl: z.string().nullable().openapi({ example: null }),
  emailVerified: z.boolean().openapi({ example: false }),
});

const uploadAvatarFormSchema = z.object({
  file: z.string().openapi({
    format: 'binary',
    description: 'JPEG, PNG, or WebP image file (validated by binary magic bytes).',
  }),
});

const userAvatarSchema = z.object({
  id: z.uuid().openapi({ example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' }),
  url: z.string().openapi({
    example:
      'https://cdn.example.com/users/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d/2a7e0b6c-1d10-4b4e-8f5a-5d979f6a1234.webp',
  }),
  mimeType: z.string().openapi({ example: 'image/webp' }),
  fileSizeBytes: z.number().int().positive().openapi({ example: 48120 }),
});

/**
 * Access token: the ONLY token that travels in a response body. The client stores it in
 * memory and sends it back as `Authorization: Bearer <token>`.
 */
const accessTokenSchema = z
  .string()
  .openapi({ example: 'eyJhbGciOiJIUzI1Ni...', description: 'Short-lived (15 min) JWT.' });

/**
 * The refresh token is documented as a HEADER, never as a body field.
 *
 * This mirrors the security model exactly: the refresh token is HttpOnly and therefore
 * invisible to JavaScript. Documenting it in the body would invite a client to read it,
 * which is precisely what the model forbids.
 */
// zod-to-openapi accepts a ZodObject for response `headers`; its generator
// calls getResponseHeaders() which maps each entry through
// generateSimpleParameter(), extracting the openapi() metadata (description,
// example) and converting the Zod schema into a proper header Object at
// runtime — no type narrowing is needed.
const refreshCookieHeaderSchema = z.object({
  'Set-Cookie': z.string().openapi({
    description: [
      `Sets ${REFRESH_COOKIE_NAME}: HttpOnly, SameSite=Lax, Path=${REFRESH_COOKIE_PATH},`,
      'Secure in production, Max-Age = 7 days. This cookie — not the response body — carries the',
      'refresh token, so client-side JavaScript must never have access to it.',
    ].join(' '),
    example: `${REFRESH_COOKIE_NAME}=d8a2f1...; Path=${REFRESH_COOKIE_PATH}; HttpOnly; SameSite=Lax`,
  }),
});

const refreshCookieClearedHeaderSchema = z.object({
  'Set-Cookie': z.string().openapi({
    description: `Expires ${REFRESH_COOKIE_NAME} in the past so the browser stops sending it.`,
    example: `${REFRESH_COOKIE_NAME}=; Path=${REFRESH_COOKIE_PATH}; HttpOnly; SameSite=Lax; Max-Age=0`,
  }),
});

/**
 * Marks an endpoint as NOT requiring the document-level Bearer security scheme.
 * `register`, `login`, `refresh` and `logout` are reachable without an access token —
 * `refresh`/`logout` authenticate with the refresh cookie instead.
 */
const publicEndpoint = { security: [] };

// Register HTTP Route: POST /api/v1/auth/register
identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/register',
  summary: 'Register a new user account',
  description:
    'Creates a core user record, links email authentication, and establishes an initial session. ' +
    'The refresh token is returned as an HttpOnly cookie, never in the body.',
  tags: ['Identity & Authentication'],
  ...publicEndpoint,
  request: {
    body: {
      content: {
        'application/json': {
          schema: registerUserSchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'User successfully created and authenticated (refresh token set as a cookie)',
      headers: refreshCookieHeaderSchema,
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              user: authUserSchema,
              // NOTE: no `refreshToken` field — see `refreshCookieHeaderSchema`.
              tokens: z.object({ accessToken: accessTokenSchema }),
            }),
          }),
        },
      },
    },
    400: {
      description: 'Validation Error (Invalid request body)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    409: {
      description: 'Conflict Error (Email already registered)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});
// Register HTTP Route: POST /api/v1/auth/login
identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/login',
  summary: 'Authenticate with email and password',
  description:
    'Verifies credentials and starts a stateful session. The refresh token is returned as an ' +
    'HttpOnly cookie, never in the body.',
  tags: ['Identity & Authentication'],
  ...publicEndpoint,
  request: {
    body: {
      content: {
        'application/json': {
          schema: loginSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Authenticated successfully (refresh token set as a cookie)',
      headers: refreshCookieHeaderSchema,
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              user: authUserSchema,
              tokens: z.object({ accessToken: accessTokenSchema }),
            }),
          }),
        },
      },
    },
    400: {
      description: 'Validation Error (Malformed request body)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    401: {
      description: 'Unauthorized (Invalid email or password)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

// Register HTTP Route: POST /api/v1/auth/refresh
identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/refresh',
  summary: 'Rotate the refresh token and issue a new access token',
  description: [
    'Performs an atomic compare-and-swap rotation: the presented token is replaced by a brand',
    'new one, and the old one is remembered so that replaying it can be detected as theft',
    '(which revokes every session for that user).',
    '',
    'The token is read from the HttpOnly cookie. A JSON body with `refreshToken` is accepted as',
    'a fallback for non-browser clients only, and is ignored when the cookie is present.',
  ].join('\n'),
  tags: ['Identity & Authentication'],
  ...publicEndpoint,
  request: {
    body: {
      required: false,
      content: {
        'application/json': {
          schema: refreshTokenSchema,
          description: 'Optional fallback for native clients.',
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Token rotated (new refresh token set as a cookie)',
      headers: refreshCookieHeaderSchema,
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              tokens: z.object({ accessToken: accessTokenSchema }),
            }),
          }),
        },
      },
    },
    401: {
      description:
        'Unauthorized (missing, expired, revoked, already rotated, or reused token — reuse revokes all sessions)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

// Register HTTP Route: POST /api/v1/auth/logout
identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/logout',
  summary: 'End the current session and clear the refresh cookie',
  description: [
    'Revokes the session identified by the CURRENT refresh token.',
    'An already-rotated token cannot end a live session (that would let a stale cookie log the',
    'real user out), and the endpoint is idempotent: it always answers 200 and always clears the',
    'cookie, so a client can reach a signed-out state without retry logic.',
  ].join('\n'),
  tags: ['Identity & Authentication'],
  ...publicEndpoint,
  request: {
    body: {
      required: false,
      content: {
        'application/json': {
          schema: refreshTokenSchema,
          description: 'Optional fallback for native clients; ignored when the cookie is present.',
        },
      },
    },
  },
  responses: {
    200: {
      description:
        'Logged out (refresh cookie cleared); always returned, even if nothing was revoked',
      headers: refreshCookieClearedHeaderSchema,
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.null(),
          }),
        },
      },
    },
  },
});

// Register HTTP Route: GET /api/v1/auth/me
identityOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/auth/me',
  summary: 'Read the authenticated user',
  description:
    'Returns the profile of the account behind the verified access token — the same `user` shape as register/login, so a session restored via `/auth/refresh` is indistinguishable from a fresh login. This endpoint never touches the refresh cookie.',
  tags: ['Identity & Authentication'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Authenticated user profile',
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              user: authUserSchema,
            }),
          }),
        },
      },
    },
    401: {
      description:
        'Unauthorized (Missing or expired Bearer token, or the account no longer exists)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

// Register HTTP Route: PATCH /api/v1/auth/me
identityOpenApiRegistry.registerPath({
  method: 'patch',
  path: '/api/v1/auth/me',
  summary: 'Update personal profile',
  description:
    'Updates personal profile details (first name, last name, phone) for the authenticated user. Passing `avatarUrl: null` clears the avatar; upload a new avatar via `POST /api/v1/auth/me/avatar`.',
  tags: ['Identity & Authentication'],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: updateProfileSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Profile updated successfully',
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              user: authUserSchema,
            }),
          }),
        },
      },
    },
    400: {
      description: 'Validation Error',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    401: {
      description: 'Unauthorized',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

// Register HTTP Route: POST /api/v1/auth/me/avatar
identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/me/avatar',
  summary: 'Upload personal profile avatar',
  description:
    'Uploads a JPEG, PNG, or WebP profile avatar (validated by binary magic bytes) into personal user storage, updates `users.avatar_url`, and best-effort removes any previously managed avatar.',
  tags: ['Identity & Authentication'],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      required: true,
      content: {
        'multipart/form-data': {
          schema: uploadAvatarFormSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Profile avatar uploaded and linked to the authenticated user',
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              user: authUserSchema,
              avatar: userAvatarSchema,
            }),
          }),
        },
      },
    },
    400: {
      description: 'Missing, oversized, unsupported, or invalid image file',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    401: {
      description: 'Unauthorized',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    404: {
      description: 'User account not found',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    429: {
      description: 'Upload rate limit exceeded',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    503: {
      description: 'Object storage temporarily unavailable',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

// Register HTTP Route: DELETE /api/v1/auth/me/avatar
identityOpenApiRegistry.registerPath({
  method: 'delete',
  path: '/api/v1/auth/me/avatar',
  summary: 'Remove personal profile avatar',
  description:
    'Clears the authenticated user profile avatar URL and best-effort deletes any previously managed personal avatar asset.',
  tags: ['Identity & Authentication'],
  security: [{ bearerAuth: [] }],
  responses: {
    200: {
      description: 'Profile avatar removed successfully',
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              user: authUserSchema,
            }),
          }),
        },
      },
    },
    401: {
      description: 'Unauthorized',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    404: {
      description: 'User account not found',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

// Register HTTP Route: POST /api/v1/auth/change-password
identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/change-password',
  summary: 'Change password',
  description: 'Changes the password for the authenticated user by verifying the current password.',
  tags: ['Identity & Authentication'],
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: changePasswordSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Password changed successfully',
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              success: z.boolean(),
              message: z.string(),
            }),
          }),
        },
      },
    },
    400: {
      description: 'Validation Error',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    401: {
      description: 'Unauthorized (Current password incorrect or session invalid)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/check-email',
  summary: 'Check if an email is registered',
  description: 'Determines whether an email address already belongs to an existing user account.',
  tags: ['Identity & Authentication'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            email: z.email().openapi({ example: 'user@example.com' }),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Check email result',
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              exists: z.boolean(),
            }),
          }),
        },
      },
    },
    400: {
      description: 'Bad Request (Invalid email format)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/request-otp',
  summary: 'Request email verification OTP',
  description: 'Dispatches a 6-digit one-time password to the target email address.',
  tags: ['Identity & Authentication'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            email: z.email().openapi({ example: 'user@example.com' }),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      description: 'OTP dispatch response',
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              message: z.string(),
              signupToken: z.string().optional(),
            }),
          }),
        },
      },
    },
  },
});

identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/verify-otp',
  summary: 'Verify email verification OTP',
  description: 'Verifies the 6-digit OTP code and marks the user account as email verified.',
  tags: ['Identity & Authentication'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            email: z.email().openapi({ example: 'user@example.com' }),
            code: z
              .string()
              .length(6)
              .regex(/^\d{6}$/)
              .openapi({ example: '123456' }),
            signupToken: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Email verification success',
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              user: authUserSchema.optional(),
              emailVerified: z.boolean(),
            }),
          }),
        },
      },
    },
    400: {
      description: 'Bad Request (Invalid or expired code)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

const inspectedInvitationSchema = z.object({
  email: z.email().openapi({ example: 'stylist@example.com' }),
  firstName: z.string().openapi({ example: 'Sarah' }),
  lastName: z.string().openapi({ example: 'Jenkins' }),
  businessId: z.uuid().openapi({ example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' }),
  businessName: z.string().openapi({ example: 'Luxe Studio' }),
  roleName: z.string().openapi({ example: 'Basic' }),
  requiresPasswordSetup: z.boolean().openapi({ example: true }),
  expiresAt: z.string().datetime(),
});

identityOpenApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/auth/invitations/inspect',
  summary: 'Inspect a staff workspace invitation token',
  description:
    'Validates an unconsumed, non-expired staff invitation token and returns recipient & workspace metadata, including whether password setup is required.',
  tags: ['Identity & Authentication'],
  ...publicEndpoint,
  request: {
    query: inspectInvitationQuerySchema,
  },
  responses: {
    200: {
      description: 'Invitation token is valid',
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              invitation: inspectedInvitationSchema,
            }),
          }),
        },
      },
    },
    400: {
      description: 'Bad Request (Invalid, expired, or consumed invitation token)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

identityOpenApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/auth/invitations/accept',
  summary: 'Accept a staff workspace invitation',
  description:
    'Atomically consumes the one-time invitation token, sets up credentials (or verifies existing account ownership), activates workspace membership, and issues an authenticated session (refresh token via HttpOnly cookie).',
  tags: ['Identity & Authentication'],
  ...publicEndpoint,
  request: {
    body: {
      content: {
        'application/json': {
          schema: acceptInvitationSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Invitation accepted and session issued (refresh token set as a cookie)',
      headers: refreshCookieHeaderSchema,
      content: {
        'application/json': {
          schema: envelopeSchema.extend({
            data: z.object({
              user: authUserSchema,
              businessId: z.uuid(),
              tokens: z.object({ accessToken: accessTokenSchema }),
            }),
          }),
        },
      },
    },
    400: {
      description: 'Validation Error (Invalid/expired token or missing required password)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    401: {
      description: 'Unauthorized (Invalid password for existing account)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
    409: {
      description: 'Conflict (Invitation already accepted)',
      content: {
        'application/json': {
          schema: errorResponseSchema,
        },
      },
    },
  },
});

// Export the shared schemas for reuse across module registries.
export { envelopeSchema, errorDetailsSchema, errorResponseSchema, errorSchema };

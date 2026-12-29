import {
  ApiError,
  clientApi,
  getSessionEpoch,
  type Portal,
  partnerApi,
  refreshAccessToken,
  setPortalAccessToken,
  unwrap,
} from '@/lib/api-client';

export interface AuthUser {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  emailVerified?: boolean;
}

export interface LoginResult {
  user: AuthUser;
  accessToken: string;
}

export class AuthApiError extends ApiError {
  constructor(status: number, message: string, details?: Record<string, string>) {
    super(status, message, details);
    this.name = 'AuthApiError';
  }
}

export class InvitationSessionConflictError extends AuthApiError {}

function productMessage(status: number, serverMessage: string | null): string {
  if (serverMessage && (status === 400 || status === 401 || status === 403 || status === 404)) {
    return serverMessage;
  }
  switch (status) {
    case 401:
      return 'Email or password is incorrect.';
    case 409:
      return 'An account with this email already exists. Sign in instead.';
    case 404:
      return 'That request could not be found. Try again.';
    default:
      if (status >= 500) return 'Something went wrong. Please try again.';
      return serverMessage ?? 'Something went wrong. Please try again.';
  }
}

/** Auth endpoints are portal-aware only in their SIDE EFFECTS (which portal's
 * in-memory token store gets the new access token), so each call picks the
 * client for the portal it is authenticating. */
function authClient(portal: Portal) {
  return portal === 'partner' ? partnerApi : clientApi;
}

export async function loginRequest(
  email: string,
  password: string,
  portal: Portal,
): Promise<LoginResult> {
  const startEpoch = getSessionEpoch();
  const res = await authClient(portal).POST('/api/v1/auth/login', {
    body: { email, password },
  });
  const data = unwrap<{ user: AuthUser; tokens: { accessToken: string } }>(
    res,
    AuthApiError,
    productMessage,
  );
  if (getSessionEpoch() === startEpoch) {
    setPortalAccessToken(portal, data.tokens.accessToken);
  }
  return { user: data.user, accessToken: data.tokens.accessToken };
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export async function registerRequest(
  payload: RegisterPayload,
  portal: Portal,
): Promise<LoginResult> {
  const startEpoch = getSessionEpoch();
  const res = await authClient(portal).POST('/api/v1/auth/register', {
    body: payload,
  });
  const data = unwrap<{ user: AuthUser; tokens: { accessToken: string } }>(
    res,
    AuthApiError,
    productMessage,
  );
  if (getSessionEpoch() === startEpoch) {
    setPortalAccessToken(portal, data.tokens.accessToken);
  }
  return { user: data.user, accessToken: data.tokens.accessToken };
}

export async function refreshRequest(portal: Portal): Promise<string> {
  // The single-flight refresh lives in `@/lib/api-client` and is shared with
  // the 401 interceptor — two concurrent rotations of the HttpOnly cookie
  // would fail the backend's atomic CAS and log the user out.
  const token = await refreshAccessToken(portal);
  if (!token) {
    throw new AuthApiError(401, 'Your session has expired. Please sign in again.');
  }
  return token;
}

export async function logoutRequest(portal: Portal): Promise<void> {
  setPortalAccessToken(portal, null);
  setPortalAccessToken(portal === 'partner' ? 'client' : 'partner', null);
  try {
    const res = await authClient(portal).POST('/api/v1/auth/logout');
    unwrap<null>(res, AuthApiError, productMessage);
  } catch {
    // Ignore backend logout errors to ensure clean frontend state
  }
}

export async function meRequest(portal: Portal): Promise<{ user: AuthUser }> {
  const res = await authClient(portal).GET('/api/v1/auth/me');
  return unwrap<{ user: AuthUser }>(res, AuthApiError, productMessage);
}

export interface UpdateProfilePayload {
  firstName: string;
  lastName: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

export async function updateProfileRequest(
  payload: UpdateProfilePayload,
  portal: Portal,
): Promise<{ user: AuthUser }> {
  const res = await authClient(portal).PATCH('/api/v1/auth/me', {
    body: payload,
  });
  return unwrap<{ user: AuthUser }>(res, AuthApiError, productMessage);
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export async function changePasswordRequest(
  payload: ChangePasswordPayload,
  portal: Portal,
): Promise<{ success: boolean; message: string }> {
  const res = await authClient(portal).POST('/api/v1/auth/change-password', {
    body: payload,
  });
  return unwrap<{ success: boolean; message: string }>(res, AuthApiError, productMessage);
}

export async function checkEmailRequest(email: string): Promise<{ exists: boolean }> {
  const res = await clientApi.POST('/api/v1/auth/check-email', {
    body: { email: email.trim().toLowerCase() },
  });
  return unwrap<{ exists: boolean }>(res, AuthApiError, productMessage);
}

export async function requestOtpRequest(
  email: string,
  _portal?: Portal,
): Promise<{ message: string; signupToken?: string }> {
  const res = await clientApi.POST('/api/v1/auth/request-otp', {
    body: { email: email.trim().toLowerCase() },
  });
  return unwrap<{ message: string; signupToken?: string }>(res, AuthApiError, productMessage);
}

export async function verifyOtpRequest(
  email: string,
  code: string,
  signupToken?: string,
  _portal?: Portal,
): Promise<{ user?: AuthUser; emailVerified: boolean }> {
  const res = await clientApi.POST('/api/v1/auth/verify-otp', {
    body: {
      email: email.trim().toLowerCase(),
      code: code.trim(),
      ...(signupToken ? { signupToken } : {}),
    },
  });
  return unwrap<{ user?: AuthUser; emailVerified: boolean }>(res, AuthApiError, productMessage);
}

export interface InspectedInvitation {
  email: string;
  firstName: string;
  lastName: string;
  businessId: string;
  businessName: string;
  roleName: string;
  requiresPasswordSetup: boolean;
  expiresAt: string;
}

export interface AcceptInvitationPayload {
  token: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  deviceName?: string;
  confirmSessionSwitch?: boolean;
}

export interface AcceptInvitationResult {
  user: AuthUser;
  businessId: string;
  accessToken: string;
}

export async function inspectInvitationRequest(token: string): Promise<InspectedInvitation> {
  const res = await partnerApi.GET('/api/v1/auth/invitations/inspect', {
    params: { query: { token } },
  });
  const data = unwrap<{ invitation: InspectedInvitation }>(res, AuthApiError, productMessage);
  return data.invitation;
}

export async function acceptInvitationRequest(
  payload: AcceptInvitationPayload,
): Promise<AcceptInvitationResult> {
  const startEpoch = getSessionEpoch();
  const res = await partnerApi.POST('/api/v1/auth/invitations/accept', {
    body: {
      token: payload.token,
      password: payload.password,
      firstName: payload.firstName,
      lastName: payload.lastName,
      deviceName: payload.deviceName,
      deviceType: 'desktop',
      confirmSessionSwitch: payload.confirmSessionSwitch,
    },
  });
  if (res.error?.error?.code === 'ACTIVE_SESSION_CONFLICT') {
    throw new InvitationSessionConflictError(409, res.error.error.message);
  }
  const data = unwrap<{
    user: AuthUser;
    businessId: string;
    tokens: { accessToken: string };
  }>(res, AuthApiError, productMessage);
  if (getSessionEpoch() === startEpoch) {
    setPortalAccessToken('partner', data.tokens.accessToken);
  }
  return {
    user: data.user,
    businessId: data.businessId,
    accessToken: data.tokens.accessToken,
  };
}

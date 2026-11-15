/**
 * CENTRAL WORKSPACE CAPABILITY & ACCESS EVALUATOR
 *
 * Implements a pure, declarative capability evaluation engine for the Salon platform.
 * Supports:
 *   - Explicit `allOf` semantics (all listed permissions required)
 *   - Explicit `anyOf` semantics (at least one listed permission required)
 *   - Automatic System Owner bypass
 *   - Explicit 4-state lifecycle: 'loading' | 'allowed' | 'denied' | 'error'
 *   - Fail-closed evaluation for unknown, malformed, or missing permissions
 *
 * NOTE: This file is intentionally pure (zero React/DOM dependencies) so it can be
 * tested comprehensively in isolation. React hooks reside in `hooks.ts`.
 */

export type CapabilityPolicy =
  | string
  | { readonly permission: string }
  | { readonly allOf: readonly string[]; readonly anyOf?: readonly string[] }
  | { readonly anyOf: readonly string[]; readonly allOf?: readonly string[] };

export type EvaluationStatus = 'loading' | 'allowed' | 'denied' | 'error';

export type EvaluationReason =
  | 'owner_bypass'
  | 'permitted'
  | 'lacks_permission'
  | 'loading'
  | 'error'
  | 'unauthenticated';

export interface EvaluationResult {
  /** Boolean shorthand for conditional rendering */
  allowed: boolean;
  /** Granular status to distinguish network loading, network errors, and explicit authorization denials */
  status: EvaluationStatus;
  /** Whether the user possesses System Owner bypass status */
  isOwner: boolean;
  /** Explanatory reason code for telemetry, debugging, and audit logging */
  reason: EvaluationReason;
}

export interface PermissionQueryState {
  isLoading?: boolean;
  isError?: boolean;
}

export interface EvaluatorContext {
  roleId?: string;
  roleName?: string;
  isOwner: boolean;
  permissions: readonly string[] | Set<string>;
}

/**
 * Evaluates whether an authenticated member satisfies a given capability policy.
 *
 * @param policy - The capability requirement (string, { allOf }, { anyOf }, or composite)
 * @param context - The caller's permissions payload (from `me/permissions`)
 * @param queryState - Optional React Query loading/error status
 */
export function evaluateCapability(
  policy: CapabilityPolicy | null | undefined,
  context: EvaluatorContext | null | undefined,
  queryState?: PermissionQueryState,
): EvaluationResult {
  // 1. Check Query Network Error
  if (queryState?.isError) {
    return {
      allowed: false,
      status: 'error',
      isOwner: false,
      reason: 'error',
    };
  }

  // 2. Check Query In-Flight Loading State
  if (queryState?.isLoading || context === undefined) {
    return {
      allowed: false,
      status: 'loading',
      isOwner: false,
      reason: 'loading',
    };
  }

  // 3. Check Unauthenticated / Missing Context
  if (context === null) {
    return {
      allowed: false,
      status: 'denied',
      isOwner: false,
      reason: 'unauthenticated',
    };
  }

  // 4. System Owner Bypass (System Owners hold tenant-wide authority)
  if (context.isOwner) {
    return {
      allowed: true,
      status: 'allowed',
      isOwner: true,
      reason: 'owner_bypass',
    };
  }

  // 5. Unrestricted Action (no policy specified)
  if (policy === null || policy === undefined) {
    return {
      allowed: true,
      status: 'allowed',
      isOwner: false,
      reason: 'permitted',
    };
  }

  // 6. Normalize Policy Definition
  let allOf: readonly string[] = [];
  let anyOf: readonly string[] = [];

  if (typeof policy === 'string') {
    if (!policy.trim()) {
      return {
        allowed: false,
        status: 'denied',
        isOwner: false,
        reason: 'lacks_permission',
      };
    }
    allOf = [policy.trim()];
  } else if ('permission' in policy && typeof policy.permission === 'string') {
    if (!policy.permission.trim()) {
      return {
        allowed: false,
        status: 'denied',
        isOwner: false,
        reason: 'lacks_permission',
      };
    }
    allOf = [policy.permission.trim()];
  } else {
    if ('allOf' in policy && Array.isArray(policy.allOf)) {
      allOf = policy.allOf;
    }
    if ('anyOf' in policy && Array.isArray(policy.anyOf)) {
      anyOf = policy.anyOf;
    }
  }

  // Fail-closed if policy had neither allOf nor anyOf nor valid permission string
  if (allOf.length === 0 && anyOf.length === 0) {
    return {
      allowed: true,
      status: 'allowed',
      isOwner: false,
      reason: 'permitted',
    };
  }

  // Prepare permission lookup set
  const permissionsSet =
    context.permissions instanceof Set ? context.permissions : new Set(context.permissions);

  // 7. Evaluate `allOf` Requirements (every code must be held)
  for (const requiredCode of allOf) {
    if (
      !requiredCode ||
      typeof requiredCode !== 'string' ||
      !permissionsSet.has(requiredCode.trim())
    ) {
      return {
        allowed: false,
        status: 'denied',
        isOwner: false,
        reason: 'lacks_permission',
      };
    }
  }

  // 8. Evaluate `anyOf` Requirements (at least one code must be held)
  if (anyOf.length > 0) {
    const hasAtLeastOne = anyOf.some(
      (candidateCode) =>
        Boolean(candidateCode) &&
        typeof candidateCode === 'string' &&
        permissionsSet.has(candidateCode.trim()),
    );

    if (!hasAtLeastOne) {
      return {
        allowed: false,
        status: 'denied',
        isOwner: false,
        reason: 'lacks_permission',
      };
    }
  }

  return {
    allowed: true,
    status: 'allowed',
    isOwner: false,
    reason: 'permitted',
  };
}

/**
 * Synchronous boolean helper for capability evaluation.
 */
export function can(
  policy: CapabilityPolicy | null | undefined,
  context: EvaluatorContext | null | undefined,
): boolean {
  return evaluateCapability(policy, context).allowed;
}

/**
 * Checks whether the context possesses ALL of the provided permissions.
 */
export function hasAll(
  permissions: readonly string[],
  context: EvaluatorContext | null | undefined,
): boolean {
  return evaluateCapability({ allOf: permissions }, context).allowed;
}

/**
 * Checks whether the context possesses AT LEAST ONE of the provided permissions.
 */
export function hasAny(
  permissions: readonly string[],
  context: EvaluatorContext | null | undefined,
): boolean {
  return evaluateCapability({ anyOf: permissions }, context).allowed;
}

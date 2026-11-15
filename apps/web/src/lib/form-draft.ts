import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';

/**
 * Pure draft comparison & form lifecycle helpers for entity editors and auth forms
 * (FE-07, FE-08, FE-10, FE-18, FE-28).
 */
export function areStringSetsEqual(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}

export type EditorCloseDecision = 'block' | 'confirm-discard' | 'close';

/**
 * Single close-policy decision shared across EditorSheetLayout and StaffEditorView (FE-08).
 * - Blocks dismissal while a mutation is in flight.
 * - Prompts for discard confirmation when editable draft state is dirty.
 * - Closes deterministically when clean or read-only.
 */
export function resolveEditorCloseDecision(params: {
  isSubmitting: boolean;
  isDirty: boolean;
  isReadOnly?: boolean;
}): EditorCloseDecision {
  if (params.isSubmitting) {
    return 'block';
  }
  if (params.isDirty && !params.isReadOnly) {
    return 'confirm-discard';
  }
  return 'close';
}

export type HydrationStrategy = 'none' | 'initial-hydrate' | 'preserve-dirty';

/**
 * Determines whether an incoming detail query payload represents the first hydration
 * of a new entity ID or a background refresh of the already-hydrated entity (FE-10).
 */
export function resolveEntityHydrationStrategy(params: {
  isEditing: boolean;
  hydratedId: string | null;
  incomingId: string | null | undefined;
}): HydrationStrategy {
  if (!params.isEditing || !params.incomingId) {
    return 'none';
  }
  return params.hydratedId !== params.incomingId ? 'initial-hydrate' : 'preserve-dirty';
}

export interface ServerValidationMapResult<TFieldValues extends FieldValues> {
  mappedFields: FieldPath<TFieldValues>[];
  unmappedEntries: Array<{ field: string; message: string }>;
  summaryMessage: string | null;
}

/**
 * Whitelist-maps backend validation `details` onto typed React Hook Form field paths (FE-28).
 * Recognised backend keys are set on their mapped field; unknown keys are preserved in
 * `unmappedEntries` and `root.server` without unsafe key casts.
 */
export function applyServerValidationErrors<TFieldValues extends FieldValues>(params: {
  details: Record<string, string> | undefined;
  serverToForm: ReadonlyMap<string, FieldPath<TFieldValues>>;
  setError: UseFormSetError<TFieldValues>;
}): ServerValidationMapResult<TFieldValues> {
  const mappedFields: FieldPath<TFieldValues>[] = [];
  const unmappedEntries: Array<{ field: string; message: string }> = [];

  if (!params.details) {
    return { mappedFields, unmappedEntries, summaryMessage: null };
  }

  for (const [backendField, message] of Object.entries(params.details)) {
    const targetField = params.serverToForm.get(backendField);
    if (targetField) {
      params.setError(targetField, { type: 'server', message });
      mappedFields.push(targetField);
    } else {
      unmappedEntries.push({ field: backendField, message });
    }
  }

  if (unmappedEntries.length > 0) {
    const unmappedSummary = unmappedEntries.map((e) => `${e.field}: ${e.message}`).join(', ');
    params.setError('root.server' as FieldPath<TFieldValues>, {
      type: 'server',
      message: unmappedSummary,
    });
    return {
      mappedFields,
      unmappedEntries,
      summaryMessage: `Please resolve the field errors: ${unmappedSummary}`,
    };
  }

  if (mappedFields.length > 0) {
    return {
      mappedFields,
      unmappedEntries,
      summaryMessage: 'Please resolve the highlighted field errors.',
    };
  }

  return { mappedFields, unmappedEntries, summaryMessage: null };
}

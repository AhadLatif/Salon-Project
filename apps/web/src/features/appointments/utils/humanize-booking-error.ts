import type { CalendarBranch, CalendarService, CalendarStaffMember } from '../types';

export interface BookingErrorHumanizerContext {
  services?: ReadonlyArray<Pick<CalendarService, 'id' | 'name'>>;
  staffMembers?: ReadonlyArray<Pick<CalendarStaffMember, 'id' | 'displayName'>>;
  branches?: ReadonlyArray<Pick<CalendarBranch, 'id' | 'name'>>;
  activeBranchId?: string | null;
  activeBranchName?: string | null;
}

const UUID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/**
 * Translates raw entity UUIDs embedded in backend scheduling/availability errors
 * into human-readable display names so user-facing error banners and toasts never
 * leak database identifiers.
 */
export function humanizeBookingError(
  rawMessage: string | undefined | null,
  context: BookingErrorHumanizerContext = {},
): string {
  const message = rawMessage?.trim();
  if (!message) {
    return 'Failed to book appointment.';
  }

  const serviceMap = new Map<string, string>();
  for (const s of context.services ?? []) {
    if (s.id && s.name) {
      serviceMap.set(s.id.toLowerCase(), s.name);
    }
  }

  const staffMap = new Map<string, string>();
  for (const m of context.staffMembers ?? []) {
    if (m.id && m.displayName) {
      staffMap.set(m.id.toLowerCase(), m.displayName);
    }
  }

  const branchMap = new Map<string, string>();
  for (const b of context.branches ?? []) {
    if (b.id && b.name) {
      branchMap.set(b.id.toLowerCase(), b.name);
    }
  }
  if (context.activeBranchId && context.activeBranchName) {
    branchMap.set(context.activeBranchId.toLowerCase(), context.activeBranchName);
  }

  let result = message;

  // 1. Contextual pattern replacements (Service <uuid>, Staff member <uuid>, branch <uuid>)
  result = result.replace(
    /\bService\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi,
    (_match, uuid: string) => {
      const name = serviceMap.get(uuid.toLowerCase());
      return name ? `"${name}"` : 'The selected service';
    },
  );

  result = result.replace(
    /\bStaff member\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi,
    (_match, uuid: string) => {
      const name = staffMap.get(uuid.toLowerCase());
      return name ? name : 'The selected team member';
    },
  );

  result = result.replace(
    /\bat branch\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi,
    (_match, uuid: string) => {
      const name = branchMap.get(uuid.toLowerCase()) || context.activeBranchName;
      return name ? `at ${name}` : 'at this location';
    },
  );

  // 2. Fallback lookup for any remaining standalone UUIDs
  result = result.replace(UUID_PATTERN, (uuid: string) => {
    const lower = uuid.toLowerCase();
    const serviceName = serviceMap.get(lower);
    if (serviceName) return `"${serviceName}"`;
    const staffName = staffMap.get(lower);
    if (staffName) return staffName;
    const branchName = branchMap.get(lower);
    if (branchName) return branchName;
    return 'this item';
  });

  return result;
}

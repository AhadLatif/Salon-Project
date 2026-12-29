import type { MarketplaceAvailableSlot } from './types';

export interface BookingDraft {
  serviceIds: string[];
  staffId?: string | undefined;
  slot: MarketplaceAvailableSlot;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  notes: string;
}

let pending: { path: string; draft: BookingDraft } | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;

/** Accept only a canonical salon profile route with an exact branch and handoff ID. */
export function bookingReturnPath(path: string | null): string | null {
  if (!path || !/^\/a\/[a-z0-9-]+\?branchId=[a-f0-9-]{36}&resume=[a-f0-9]{32}$/i.test(path)) {
    return null;
  }
  return path;
}

export function startBookingHandoff(slug: string, branchId: string, draft: BookingDraft): string {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const path = `/a/${slug}?branchId=${branchId}&resume=${nonce}`;
  clearTimeout(expiry);
  pending = { path, draft };
  expiry = setTimeout(() => {
    pending = undefined;
  }, 15 * 60_000);
  return path;
}

export function takeBookingDraft(path: string): BookingDraft | undefined {
  if (pending?.path !== path) return undefined;
  const { draft } = pending;
  pending = undefined;
  clearTimeout(expiry);
  return draft;
}

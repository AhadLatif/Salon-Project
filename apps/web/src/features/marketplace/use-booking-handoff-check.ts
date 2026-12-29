import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { fetchPublicAvailability } from './api';
import type { BookingDraft } from './booking-handoff';
import { branchDate } from './booking-time';
import type { MarketplaceAvailableSlot, PublicBusinessDetail } from './types';

export type SlotCheckStatus = 'checking' | 'failed' | 'done';

export function useBookingHandoffCheck(
  draft: BookingDraft | undefined,
  primaryBranch: PublicBusinessDetail['branches'][number] | undefined,
  salon: PublicBusinessDetail,
  setSelectedSlot: (slot: MarketplaceAvailableSlot | null) => void,
  setCurrentStep: (step: 'services' | 'time') => void,
) {
  const [slotCheck, setSlotCheck] = useState<SlotCheckStatus>(
    draft && primaryBranch ? 'checking' : 'done',
  );
  const [handoff] = useState(() => ({
    draft,
    primaryBranch,
    salon,
  }));
  useEffect(() => {
    const { draft, primaryBranch, salon } = handoff;
    if (!draft || !primaryBranch || slotCheck !== 'checking') return;
    const [serviceId, ...additional] = draft.serviceIds;
    if (
      !serviceId ||
      !draft.serviceIds.every((id) => salon.services?.some((service) => service.id === id))
    ) {
      setSelectedSlot(null);
      setCurrentStep('services');
      setSlotCheck('done');
      toast.error('Your treatments changed. Please review your selection.');
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    void fetchPublicAvailability(
      {
        businessId: salon.id,
        branchId: primaryBranch.id,
        serviceId,
        additionalServiceIds: additional.join(',') || undefined,
        date: branchDate(new Date(draft.slot.startsAt), primaryBranch.timezone),
        staffMemberId: draft.slot.staffMemberId,
      },
      signal,
    )
      .then((slots) => {
        if (signal.aborted) return;
        const savedStart = Date.parse(draft.slot.startsAt);
        const match = slots.find(
          (slot) =>
            Date.parse(slot.startsAt) === savedStart &&
            slot.staffMemberId === draft.slot.staffMemberId &&
            savedStart >= Date.now() + 15 * 60_000,
        );
        setSelectedSlot(match ?? null);
        if (!match) {
          setCurrentStep('time');
          toast.error('That time is no longer available. Please choose another.');
        }
        setSlotCheck('done');
      })
      .catch(() => {
        if (!signal.aborted) setSlotCheck('failed');
      });
    return () => controller.abort();
  }, [handoff, setSelectedSlot, setCurrentStep, slotCheck]);

  return { slotCheck, retrySlotCheck: () => setSlotCheck('checking') };
}

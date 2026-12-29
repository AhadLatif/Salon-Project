'use client';

import { Button } from '@salon/ui';
import { formatBranchAppointment } from '../booking-time';
import type {
  MarketplaceAvailableSlot,
  MarketplaceService,
  MarketplaceStaff,
  PublicBusinessDetail,
} from '../types';
import type { SlotCheckStatus } from '../use-booking-handoff-check';

interface BookingCheckoutFormProps {
  salon: PublicBusinessDetail;
  selectedServices: MarketplaceService[];
  selectedStaff: MarketplaceStaff | null;
  timezone: string;
  selectedSlot: MarketplaceAvailableSlot | null;
  firstName: string;
  onChangeFirstName: (val: string) => void;
  lastName: string;
  onChangeLastName: (val: string) => void;
  phoneNumber: string;
  onChangePhoneNumber: (val: string) => void;
  notes: string;
  onChangeNotes: (val: string) => void;
  onSubmit: () => void;
  isPending: boolean;
  slotCheck: SlotCheckStatus;
  onRetrySlotCheck: () => void;
}

export function BookingCheckoutForm({
  salon,
  selectedServices,
  selectedStaff,
  selectedSlot,
  timezone,
  firstName,
  onChangeFirstName,
  lastName,
  onChangeLastName,
  phoneNumber,
  onChangePhoneNumber,
  notes,
  onChangeNotes,
  onSubmit,
  isPending,
  slotCheck,
  onRetrySlotCheck,
}: BookingCheckoutFormProps) {
  return (
    <div className="mt-4 space-y-4">
      {/* Summary Card */}
      <div className="rounded-card border border-border bg-surface-faded p-4 space-y-2 text-xs">
        <div className="flex justify-between font-bold text-primary">
          <span>{salon.name}</span>
          <span>{selectedServices.map((s) => s.name).join(', ')}</span>
        </div>
        <div className="flex justify-between text-2xs text-muted-foreground">
          <span>Stylist: {selectedStaff?.displayName || 'Any available specialist'}</span>
          <span>
            {selectedSlot ? formatBranchAppointment(selectedSlot.startsAt, timezone) : ''}
          </span>
        </div>
      </div>

      {/* Client Info Inputs */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <span className="text-2xs font-bold text-primary block">First name *</span>
            <input
              type="text"
              value={firstName}
              onChange={(e) => onChangeFirstName(e.target.value)}
              placeholder="Jane"
              className="h-10 w-full rounded-input border border-border bg-surface px-3 text-xs font-medium text-primary focus:border-primary focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <span className="text-2xs font-bold text-primary block">Last name</span>
            <input
              type="text"
              value={lastName}
              onChange={(e) => onChangeLastName(e.target.value)}
              placeholder="Doe"
              className="h-10 w-full rounded-input border border-border bg-surface px-3 text-xs font-medium text-primary focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-2xs font-bold text-primary block">Phone number</span>
          <input
            type="tel"
            value={phoneNumber}
            onChange={(e) => onChangePhoneNumber(e.target.value)}
            placeholder="+1 (555) 000-0000"
            className="h-10 w-full rounded-input border border-border bg-surface px-3 text-xs font-medium text-primary focus:border-primary focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <span className="text-2xs font-bold text-primary block">Special requests / notes</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            placeholder="Optional preferences for stylist"
            className="h-10 w-full rounded-input border border-border bg-surface px-3 text-xs font-medium text-primary focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {slotCheck === 'checking' && <p role="status">Checking your selected time…</p>}
      {slotCheck === 'failed' && (
        <div className="space-y-2">
          <p role="status">Could not check your selected time. Your selection is still here.</p>
          <Button variant="outline" onClick={onRetrySlotCheck}>
            Retry time check
          </Button>
        </div>
      )}
      <div className="pt-2">
        <Button
          size="lg"
          disabled={slotCheck !== 'done' || isPending}
          onClick={onSubmit}
          className="w-full rounded-btn bg-primary text-primary-foreground hover:bg-gray-800 font-bold text-xs h-11"
        >
          {isPending ? 'Confirming reservation…' : 'Confirm & Reserve Appointment'}
        </Button>
      </div>
    </div>
  );
}

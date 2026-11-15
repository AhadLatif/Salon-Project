'use client';

import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@salon/ui';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronDown,
  Clock,
  CreditCard,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatMoney } from '@/lib/money';
import {
  branchWallTimeToUtcIso,
  formatBranchDateDisplay,
  formatBranchTimeDisplay,
  formatInBranchZone,
  normalizeTimeZone,
} from '../../utils/branch-timezone';
import { AppointmentSummarySegmentCard } from './appointment-summary-segment-card';
import { formatDurationLabel, formatTime24to12 } from './segment-timing';
import { type DraftSegment, getClientContactDisplay, type SelectedClient } from './types';

interface AppointmentSummaryPanelProps {
  selectedDate: Date;
  branchTimezone?: string | null;
  bookingError?: string | null;
  selectedClient: SelectedClient | null;
  onChangeClient: () => void;
  onChangeDate?: (date: Date) => void;
  segments: DraftSegment[];
  onEditSegment: (segment: DraftSegment) => void;
  onRemoveSegment: (segmentId: string) => void;
  onAddService: () => void;
  notes: string;
  onNotesChange: (notes: string) => void;
  onSave: () => void;
  onCheckout?: () => void;
  isSaving?: boolean;
  onClose: () => void;
}

export function AppointmentSummaryPanel({
  selectedDate,
  branchTimezone,
  bookingError,
  selectedClient,
  onChangeClient,
  onChangeDate,
  segments,
  onEditSegment,
  onRemoveSegment,
  onAddService,
  notes,
  onNotesChange,
  onSave,
  onCheckout,
  isSaving = false,
  onClose,
}: AppointmentSummaryPanelProps) {
  const [showNotesInput, setShowNotesInput] = useState(Boolean(notes));
  const effectiveTimeZone = normalizeTimeZone(branchTimezone);

  // Compute totals
  const { totalMinutes, totalPriceCents, hasAnyConflict } = useMemo(() => {
    let mins = 0;
    let cents = 0;
    let conflict = false;
    for (const seg of segments) {
      mins += seg.durationMinutes;
      cents += Math.round(Number.parseFloat(seg.price || '0') * 100);
      if (seg.hasConflict) conflict = true;
    }
    return { totalMinutes: mins, totalPriceCents: cents, hasAnyConflict: conflict };
  }, [segments]);

  const formatTime = (date: Date) => formatBranchTimeDisplay(date, effectiveTimeZone);

  const formatDateLabel = (date: Date) => formatBranchDateDisplay(date, effectiveTimeZone);

  const branchParts = useMemo(
    () => formatInBranchZone(selectedDate, effectiveTimeZone),
    [selectedDate, effectiveTimeZone],
  );

  const timeOptions = useMemo(() => {
    const set = new Set<string>();
    for (let h = 7; h <= 21; h++) {
      for (let m = 0; m < 60; m += 15) {
        if (h === 21 && m > 0) break;
        set.add(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
      }
    }
    set.add(branchParts.timeStr);
    return Array.from(set).sort();
  }, [branchParts.timeStr]);

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextDateStr = e.target.value;
    if (!nextDateStr || !onChangeDate) return;
    const nextUtcIso = branchWallTimeToUtcIso(nextDateStr, branchParts.timeStr, effectiveTimeZone);
    onChangeDate(new Date(nextUtcIso));
  };

  const handleTimeSelect = (nextTimeStr: string) => {
    if (!onChangeDate) return;
    const nextUtcIso = branchWallTimeToUtcIso(branchParts.dateStr, nextTimeStr, effectiveTimeZone);
    onChangeDate(new Date(nextUtcIso));
  };

  return (
    <div className="flex flex-col h-full w-full flex-1 bg-surface min-w-0">
      {/* Top Header with Quick Date & Time Dropdown */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          {/* Quick Date Trigger: the native date input sits transparently over the pill, so every
              click/tap opens the browser's own picker (no showPicker() timing/visibility traps). */}
          <div className="relative flex items-center shrink-0">
            <div className="pointer-events-none flex items-center gap-1.5 px-3 py-1 rounded-btn text-primary border border-border/60 bg-surface shadow-sm whitespace-nowrap">
              <CalendarIcon className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="text-xs font-bold text-primary whitespace-nowrap">
                {formatDateLabel(selectedDate)}
              </span>
              <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
            </div>
            {onChangeDate && (
              <input
                type="date"
                min={formatInBranchZone(new Date(), effectiveTimeZone).dateStr}
                value={branchParts.dateStr}
                onChange={handleDateChange}
                aria-label="Change appointment date"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            )}
          </div>

          {/* Quick Time Trigger */}
          {onChangeDate && (
            <Select value={branchParts.timeStr} onValueChange={handleTimeSelect}>
              <SelectTrigger
                aria-label="Change appointment time"
                className="h-7 px-2.5 text-xs font-bold rounded-btn border-border/60 bg-surface shadow-sm hover:bg-surface-faded w-auto gap-1 cursor-pointer"
              >
                <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
                <SelectValue>{formatTime24to12(branchParts.timeStr)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {timeOptions.map((t) => (
                  <SelectItem key={t} value={t} className="text-xs">
                    {formatTime24to12(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="md:hidden p-1 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-none">
        {bookingError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-card border border-danger/30 bg-danger-subtle p-3 text-xs text-danger"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Unable to complete booking</p>
              <p className="text-3xs text-danger/90">{bookingError}</p>
            </div>
          </div>
        )}

        {/* Client Card */}
        <div className="flex items-center justify-between p-3 rounded-card border border-border bg-surface-faded/30 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold shrink-0">
              {selectedClient?.firstName ? selectedClient.firstName.charAt(0).toUpperCase() : 'W'}
            </div>
            <div className="min-w-0">
              <h4 className="truncate text-xs font-bold text-primary">
                {selectedClient
                  ? `${selectedClient.firstName} ${selectedClient.lastName || ''}`
                  : 'Walk-In Client'}
              </h4>
              <p className="truncate text-3xs text-muted-foreground">
                {getClientContactDisplay(selectedClient)}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onChangeClient}
            className="rounded-btn text-xs font-semibold h-7 px-2.5 text-muted-foreground hover:text-primary cursor-pointer"
          >
            {selectedClient ? 'Change' : 'Select client'}
          </Button>
        </div>

        {/* Services & Staff Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
              Services ({segments.length})
            </span>
          </div>

          <div className="space-y-2.5">
            {segments.map((seg, idx) => (
              <AppointmentSummarySegmentCard
                key={seg.id || idx}
                segment={seg}
                onEditSegment={onEditSegment}
                onRemoveSegment={onRemoveSegment}
                formatTime={formatTime}
              />
            ))}
          </div>

          {/* Add Another Service Button matching Fresha desktop-03 & desktop-05 */}
          <div>
            <button
              type="button"
              onClick={onAddService}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-btn text-xs font-semibold bg-surface-faded border border-border text-primary hover:bg-surface hover:border-gray-400 transition-colors cursor-pointer shadow-sm"
            >
              <Plus className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Add service</span>
            </button>
          </div>
        </div>

        {/* Booking Notes */}
        <div className="space-y-1.5 pt-1">
          {showNotesInput ? (
            <div className="space-y-1">
              <label
                htmlFor="booking-notes"
                className="text-2xs font-semibold text-muted-foreground"
              >
                Booking notes
              </label>
              <Input
                id="booking-notes"
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                placeholder="Special requests or client instructions..."
                className="h-9 text-xs rounded-input bg-surface border-border"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowNotesInput(true)}
              className="text-2xs font-semibold text-muted-foreground hover:text-primary transition-colors cursor-pointer"
            >
              + Add booking notes
            </button>
          )}
        </div>
      </div>

      {/* Sticky Bottom Footer */}
      <div className="p-4 border-t border-border bg-surface shadow-md space-y-3 shrink-0">
        <div className="flex items-center justify-between text-xs">
          <div>
            <span className="text-2xs font-semibold text-muted-foreground">Total: </span>
            <span className="font-bold text-primary">
              {formatDurationLabel(totalMinutes)} •{' '}
              {formatMoney(totalPriceCents, { inCents: true })}
            </span>
          </div>
          <div className="text-right">
            <span className="text-2xs font-semibold text-muted-foreground">To pay: </span>
            <span className="text-sm font-bold text-primary">
              {formatMoney(totalPriceCents, { inCents: true })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onCheckout && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCheckout}
              disabled={isSaving || hasAnyConflict}
              className="rounded-btn text-xs font-semibold h-9 px-3 gap-1.5 border-border hover:bg-surface-faded cursor-pointer"
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>Checkout</span>
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            onClick={onSave}
            disabled={isSaving || hasAnyConflict}
            className="flex-1 rounded-btn text-xs font-semibold h-9 bg-primary text-primary-foreground hover:bg-gray-800 disabled:opacity-50 cursor-pointer shadow-sm"
          >
            {isSaving ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </span>
            ) : hasAnyConflict ? (
              <span className="flex items-center gap-1.5 text-danger-subtle">
                <AlertTriangle className="h-3.5 w-3.5 text-danger" />
                <span>Resolve conflicts</span>
              </span>
            ) : (
              <span>Save appointment</span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

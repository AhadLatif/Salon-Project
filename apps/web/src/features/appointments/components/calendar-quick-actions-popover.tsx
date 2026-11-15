'use client';

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { Calendar as CalendarIcon, CalendarPlus, CalendarX, Users, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useActiveBusiness } from '@/features/business/context';
import { useCapability } from '@/features/rbac';
import { useIsMobile } from '@/lib/use-media-query';
import { appointmentAccess } from '../access';
import type { CalendarViewMode } from '../types';
import { normalizeTimeZone } from '../utils/branch-timezone';

interface CalendarQuickActionsPopoverProps {
  open: boolean;
  date: Date | null;
  staffId?: string;
  viewMode: CalendarViewMode;
  onClose: () => void;
  onAddAppointment: (date: Date, staffId?: string) => void;
  onSwitchView: (mode: CalendarViewMode, date: Date) => void;
  position?: { x: number; y: number } | null;
}

export function CalendarQuickActionsPopover({
  open,
  date,
  staffId,
  viewMode,
  onClose,
  onAddAppointment,
  onSwitchView,
  position,
}: CalendarQuickActionsPopoverProps) {
  const isMobile = useIsMobile();
  const { activeBranch } = useActiveBusiness();
  const branchTimeZone = normalizeTimeZone(activeBranch?.timezone);
  const cardRef = useRef<HTMLDivElement>(null);
  const { allowed: canCreateBooking } = useCapability(appointmentAccess.createBooking);

  // Close when clicking outside on Desktop
  useEffect(() => {
    if (!open || isMobile) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, isMobile]);

  useEffect(() => {
    if (!open || !cardRef.current) return;
    const el = cardRef.current;
    if (position) {
      const popoverWidth = 224;
      const popoverHeight = 240;
      let left = position.x + 12;
      if (left + popoverWidth > window.innerWidth - 16) {
        left = Math.max(16, position.x - popoverWidth - 12);
      }
      const top = Math.max(16, Math.min(position.y, window.innerHeight - popoverHeight - 16));
      el.style.top = `${top}px`;
      el.style.left = `${left}px`;
      el.style.transform = '';
    } else {
      el.style.top = '50%';
      el.style.left = '50%';
      el.style.transform = 'translate(-50%, -50%)';
    }
  }, [position, open]);

  if (!open || !date) return null;
  if (!canCreateBooking && viewMode !== 'month') return null;

  // Month view passes a bare day; every other view passes a concrete slot instant.
  const hasSpecificTime = viewMode !== 'month';

  const formattedTime = hasSpecificTime
    ? new Intl.DateTimeFormat('en-US', {
        timeZone: branchTimeZone,
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
        .format(date)
        .toLowerCase()
        .replace(/\s+/g, '')
    : new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }).format(date);

  const viewSwitchLabel = viewMode === 'month' ? 'Day view' : 'Month view';
  const targetSwitchMode: CalendarViewMode = viewMode === 'month' ? 'day' : 'month';

  const actionButtons = (
    <div className="space-y-0.5">
      {canCreateBooking && (
        <>
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddAppointment(date, staffId);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-input text-xs font-semibold text-primary hover:bg-surface-faded transition-colors text-left cursor-pointer"
          >
            <CalendarPlus className="h-4 w-4 text-primary" />
            <span>Add appointment</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onAddAppointment(date, staffId);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-input text-xs font-semibold text-primary hover:bg-surface-faded transition-colors text-left cursor-pointer"
          >
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>Add group appointment</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onAddAppointment(date, staffId);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-input text-xs font-semibold text-primary hover:bg-surface-faded transition-colors text-left cursor-pointer"
          >
            <CalendarX className="h-4 w-4 text-muted-foreground" />
            <span>Add blocked time</span>
          </button>
        </>
      )}

      {viewMode === 'month' && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onSwitchView(targetSwitchMode, date);
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-input text-xs font-semibold text-primary hover:bg-surface-faded transition-colors text-left cursor-pointer"
        >
          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
          <span>{viewSwitchLabel}</span>
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* 1. Desktop Popover: Anchored card with NO backdrop blur (matching Fresha Image 1 & 2) */}
      {!isMobile && (
        <div className="fixed z-50 animate-step-enter" ref={cardRef}>
          <div className="w-56 max-w-[calc(100vw-2rem)] rounded-card border border-border bg-surface shadow-lg p-3 space-y-2">
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <h4 className="text-xs font-bold text-primary">{formattedTime}</h4>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Actions */}
            {actionButtons}
          </div>
        </div>
      )}

      {/* 2. Mobile Bottom Sheet (< md:) */}
      {isMobile && (
        <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
          <SheetContent
            side="bottom"
            hideCloseButton
            className="w-full rounded-t-modal p-4 space-y-3 bg-surface border-t border-border"
          >
            <SheetTitle className="sr-only">Quick Actions</SheetTitle>
            <SheetDescription className="sr-only">
              Appointment options for selected slot
            </SheetDescription>

            <div className="flex items-center justify-between pb-2 border-b border-border">
              <h4 className="text-sm font-bold text-primary">{formattedTime}</h4>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {actionButtons}
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}

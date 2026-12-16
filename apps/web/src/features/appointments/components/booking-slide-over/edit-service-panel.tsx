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
import { AlertTriangle, ArrowLeft, DollarSign, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CalendarService, CalendarStaffMember } from '../../types';
import { formatAppointmentMoney } from '../../utils/appointment-money';
import {
  branchWallTimeToUtcIso,
  formatBranchTimeDisplay,
  formatInBranchZone,
  normalizeTimeZone,
} from '../../utils/branch-timezone';
import {
  checkSegmentConflict,
  type ExistingAppointmentsList,
  formatDurationLabel,
  formatTime24to12,
} from './segment-timing';
import type { DraftSegment } from './types';

interface EditServicePanelProps {
  segment: DraftSegment;
  segmentIndex?: number;
  branchTimezone?: string | null;
  currency?: string;
  services: CalendarService[];
  staffMembers: CalendarStaffMember[];
  existingAppointments?: ExistingAppointmentsList;
  onSaveSegment: (updated: DraftSegment) => void;
  onDeleteSegment?: (segmentId: string) => void;
  onBack: () => void;
  onClose: () => void;
}

export function EditServicePanel({
  segment,
  segmentIndex = 0,
  branchTimezone,
  currency,
  services,
  staffMembers,
  existingAppointments = [],
  onSaveSegment,
  onDeleteSegment,
  onBack,
  onClose,
}: EditServicePanelProps) {
  const effectiveTimeZone = normalizeTimeZone(branchTimezone);

  const [serviceId, setServiceId] = useState(segment.serviceId);
  const [staffMemberId, setStaffMemberId] = useState(segment.staffMemberId);
  const [price, setPrice] = useState(segment.price);
  const [durationMinutes, setDurationMinutes] = useState(segment.durationMinutes);
  const [startTime, setStartTime] = useState<Date>(new Date(segment.startTime));

  const selectedService = services.find((s) => s.id === serviceId) || services[0];
  const selectedStaff = staffMembers.find((s) => s.id === staffMemberId) || staffMembers[0];

  const eligibleStaff = useMemo(() => {
    return staffMembers.filter((st) => {
      if (st.serviceIds && st.serviceIds.length > 0) {
        return st.serviceIds.includes(serviceId);
      }
      return true;
    });
  }, [staffMembers, serviceId]);

  const handleServiceChange = (nextServiceId: string) => {
    setServiceId(nextServiceId);
    const nextSvc = services.find((s) => s.id === nextServiceId);
    if (nextSvc) {
      setPrice(nextSvc.price);
      setDurationMinutes(nextSvc.durationMinutes);
    }
    const nextEligibleStaff = staffMembers.filter((st) => {
      if (st.serviceIds && st.serviceIds.length > 0) {
        return st.serviceIds.includes(nextServiceId);
      }
      return true;
    });
    if (nextEligibleStaff.length > 0 && !nextEligibleStaff.some((st) => st.id === staffMemberId)) {
      setStaffMemberId(nextEligibleStaff[0].id);
    }
  };

  const hasConflict = useMemo(() => {
    return checkSegmentConflict(staffMemberId, startTime, durationMinutes, existingAppointments);
  }, [staffMemberId, startTime, durationMinutes, existingAppointments]);

  const branchParts = useMemo(
    () => formatInBranchZone(startTime, effectiveTimeZone),
    [startTime, effectiveTimeZone],
  );

  // Compute "Next available" quick-jump chips in the branch's civil timezone
  const nextAvailableSlots = useMemo(() => {
    const slots: Date[] = [];
    const dateStr = branchParts.dateStr;

    for (let h = 8; h < 20 && slots.length < 4; h++) {
      for (let m = 0; m < 60 && slots.length < 4; m += 15) {
        const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        const candidateDate = new Date(branchWallTimeToUtcIso(dateStr, timeStr, effectiveTimeZone));
        if (candidateDate.getTime() === startTime.getTime()) continue;
        if (
          !checkSegmentConflict(staffMemberId, candidateDate, durationMinutes, existingAppointments)
        ) {
          slots.push(candidateDate);
        }
      }
    }
    return slots;
  }, [
    branchParts.dateStr,
    effectiveTimeZone,
    staffMemberId,
    startTime,
    durationMinutes,
    existingAppointments,
  ]);

  const handleApplyNextAvailable = (slotDate: Date) => {
    setStartTime(new Date(slotDate));
  };

  const handleSave = () => {
    onSaveSegment({
      ...segment,
      serviceId,
      serviceName: selectedService?.name || segment.serviceName,
      staffMemberId,
      staffName: selectedStaff?.displayName || segment.staffName,
      price: selectedService?.price ?? price,
      durationMinutes,
      startTime,
      hasConflict,
    });
  };

  // Generate 15-minute time string options for select (plus current value if off-grid)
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

  const handleTimeChange = (timeStr: string) => {
    const nextIso = branchWallTimeToUtcIso(branchParts.dateStr, timeStr, effectiveTimeZone);
    setStartTime(new Date(nextIso));
  };

  return (
    <div className="flex flex-col h-full w-full flex-1 bg-surface min-w-0 animate-slide-in-right">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-border">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="rounded-btn text-xs font-semibold h-8 px-2.5 text-muted-foreground hover:text-primary hover:bg-surface-faded cursor-pointer"
            aria-label="Back to summary"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            <span>Back</span>
          </Button>
          <h3 className="text-sm font-bold text-primary">Edit service</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer md:hidden"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-none">
        {/* Conflict Alert Banner */}
        {hasConflict && (
          <div className="p-3 rounded-card border border-danger/30 bg-danger-subtle text-danger space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-danger">
              <AlertTriangle className="h-4 w-4 shrink-0 text-danger" />
              <span>Preliminary team member conflict</span>
            </div>
            <p className="text-3xs text-danger/90 pl-5">
              {selectedStaff?.displayName} has another booking scheduled during this time window.
              Pick a next available slot below or verify on save.
            </p>
          </div>
        )}

        {/* Smart Next Available Slot Chips */}
        {nextAvailableSlots.length > 0 && (
          <div className="p-3 rounded-card border border-border bg-surface-faded/30 space-y-2">
            <span className="text-3xs font-bold uppercase tracking-wider text-muted-foreground">
              Next available slots ({effectiveTimeZone}):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {nextAvailableSlots.map((slot) => (
                <button
                  key={slot.toISOString()}
                  type="button"
                  onClick={() => handleApplyNextAvailable(slot)}
                  className="px-2.5 py-1 text-2xs font-semibold rounded-pill bg-surface border border-border hover:border-primary hover:bg-surface-faded text-primary transition-colors cursor-pointer shadow-sm"
                >
                  {formatBranchTimeDisplay(slot, effectiveTimeZone)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Service Picker */}
        <div className="space-y-1.5">
          <label htmlFor="service-select" className="text-2xs font-semibold text-muted-foreground">
            Service
          </label>
          <Select value={serviceId} onValueChange={handleServiceChange}>
            <SelectTrigger
              id="service-select"
              className="h-9 text-xs rounded-input bg-surface border-border"
            >
              <SelectValue placeholder="Select service..." />
            </SelectTrigger>
            <SelectContent>
              {services.map((s) => (
                <SelectItem key={s.id} value={s.id} className="text-xs">
                  {s.name} ({formatAppointmentMoney(s.price, currency)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Team Member Picker */}
        <div className="space-y-1.5">
          <label htmlFor="staff-select" className="text-2xs font-semibold text-muted-foreground">
            Team Member
          </label>
          <Select value={staffMemberId} onValueChange={setStaffMemberId}>
            <SelectTrigger
              id="staff-select"
              className="h-9 text-xs rounded-input bg-surface border-border"
            >
              <SelectValue placeholder="Assign team member..." />
            </SelectTrigger>
            <SelectContent>
              {eligibleStaff.map((st) => (
                <SelectItem key={st.id} value={st.id} className="text-xs">
                  {st.displayName} {st.jobTitle ? `(${st.jobTitle})` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {eligibleStaff.length === 0 && (
            <p className="text-3xs text-danger">
              No team members are qualified for this service at this branch.
            </p>
          )}
        </div>

        {/* Time & Duration Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1.5">
            <label htmlFor="time-select" className="text-2xs font-semibold text-muted-foreground">
              Start time
            </label>
            <Select value={branchParts.timeStr} onValueChange={handleTimeChange}>
              <SelectTrigger
                id="time-select"
                className="h-9 text-xs rounded-input bg-surface border-border"
              >
                <SelectValue placeholder="Select time...">
                  {formatTime24to12(branchParts.timeStr)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {timeOptions.map((t) => (
                  <SelectItem key={t} value={t} className="text-xs">
                    {formatTime24to12(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {segmentIndex > 0 && (
              <p className="text-3xs text-muted-foreground">
                Sequential service #{segmentIndex + 1} — adjusting time shifts the booking chain.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="duration-select"
              className="text-2xs font-semibold text-muted-foreground"
            >
              Duration
            </label>
            <Select
              value={String(durationMinutes)}
              onValueChange={(val) => setDurationMinutes(Number(val))}
            >
              <SelectTrigger
                id="duration-select"
                className="h-9 text-xs rounded-input bg-surface border-border"
              >
                <SelectValue placeholder="Duration...">
                  {formatDurationLabel(durationMinutes)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {[15, 30, 40, 45, 60, 75, 90, 105, 120, 150, 180]
                  .concat(
                    [15, 30, 40, 45, 60, 75, 90, 105, 120, 150, 180].includes(durationMinutes)
                      ? []
                      : [durationMinutes],
                  )
                  .sort((a, b) => a - b)
                  .map((mins) => (
                    <SelectItem key={mins} value={String(mins)} className="text-xs">
                      {formatDurationLabel(mins)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Read-only Catalog Price Display (FE-14) */}
        <div className="space-y-1.5">
          <label
            htmlFor="price-input"
            className="text-2xs font-semibold text-muted-foreground block"
          >
            Catalog Price
          </label>
          <div className="relative">
            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              id="price-input"
              value={selectedService?.price ?? price}
              readOnly
              disabled
              className="h-9 pl-9 pr-3 text-xs rounded-input bg-surface-faded border-border cursor-not-allowed"
              placeholder="0.00"
            />
          </div>
          <p className="text-3xs text-muted-foreground">
            Segment price is resolved from the service catalog and staff pricing tier on save.
          </p>
        </div>
      </div>

      {/* Bottom Sticky Action matching Fresha Image 2 */}
      <div className="p-4 border-t border-border bg-surface shrink-0 flex items-center gap-2.5">
        {onDeleteSegment && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDeleteSegment(segment.id)}
            aria-label="Delete service"
            className="h-9 w-9 p-0 rounded-input border-border text-danger hover:bg-danger-subtle hover:border-danger/30 transition-colors shrink-0 cursor-pointer"
          >
            <Trash2 className="h-4 w-4 text-danger" />
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          onClick={handleSave}
          className="flex-1 rounded-btn text-xs font-semibold h-9 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer shadow-sm"
        >
          <span>Apply</span>
        </Button>
      </div>
    </div>
  );
}

'use client';

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TimePicker,
} from '@salon/ui';
import { Building2, Calendar, Clock, Info, Plus, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useActiveBranch } from '@/features/branches/hooks';
import { useAddShiftToSchedule, useCreateStaffWorkSchedule, useStaffWorkSchedules } from '../hooks';

const DAYS_OF_WEEK = [
  { dayOfWeek: 1, name: 'Monday' },
  { dayOfWeek: 2, name: 'Tuesday' },
  { dayOfWeek: 3, name: 'Wednesday' },
  { dayOfWeek: 4, name: 'Thursday' },
  { dayOfWeek: 5, name: 'Friday' },
  { dayOfWeek: 6, name: 'Saturday' },
  { dayOfWeek: 7, name: 'Sunday' },
];

interface StaffShiftsPanelProps {
  staffMemberId?: string;
}

export function StaffShiftsPanel({ staffMemberId }: StaffShiftsPanelProps) {
  const { activeBranch, branches } = useActiveBranch();
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const currentBranchId = selectedBranchId || activeBranch?.id || branches[0]?.id || null;
  const currentBranch =
    branches.find((b) => b.id === currentBranchId) || activeBranch || branches[0] || null;

  // Query schedules
  const {
    data: schedules = [],
    isLoading,
    isError,
    refetch,
  } = useStaffWorkSchedules(staffMemberId ?? null, currentBranchId);

  const activeSchedule = useMemo(() => {
    return schedules.find((s) => !s.effectiveUntil) || schedules[0] || null;
  }, [schedules]);

  // Mutations
  const createScheduleMutation = useCreateStaffWorkSchedule();
  const addShiftMutation = useAddShiftToSchedule();

  // Dialog state
  const [editingDay, setEditingDay] = useState<{ dayOfWeek: number; name: string } | null>(null);
  const [startsAt, setStartsAt] = useState('09:00');
  const [endsAt, setEndsAt] = useState('17:00');
  const [dialogError, setDialogError] = useState<string | null>(null);

  function openShiftModal(
    dayOfWeek: number,
    name: string,
    existingStarts?: string,
    existingEnds?: string,
  ) {
    setEditingDay({ dayOfWeek, name });
    setStartsAt(existingStarts || '09:00');
    setEndsAt(existingEnds || '17:00');
    setDialogError(null);
  }

  async function handleInitializeSchedule() {
    if (!staffMemberId || !currentBranchId) return;

    try {
      await createScheduleMutation.mutateAsync({
        staffMemberId,
        payload: {
          branchId: currentBranchId,
          recurrencePattern: 'weekly',
          effectiveFrom: new Date().toISOString().slice(0, 10),
        },
      });
      toast.success('Weekly schedule created successfully');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to initialize work schedule');
    }
  }

  async function handleSaveShift(e: React.FormEvent) {
    e.preventDefault();
    if (!staffMemberId || !currentBranchId || !activeSchedule || !editingDay) return;

    if (startsAt >= endsAt) {
      setDialogError('End time must be strictly later than start time.');
      return;
    }

    try {
      await addShiftMutation.mutateAsync({
        staffMemberId,
        branchId: currentBranchId,
        workScheduleId: activeSchedule.id,
        payload: {
          dayOfWeek: editingDay.dayOfWeek,
          startsAt,
          endsAt,
        },
      });
      toast.success(`Shift for ${editingDay.name} updated`);
      setEditingDay(null);
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : 'Failed to save shift');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-primary flex items-center gap-2">
              <Clock className="h-5 w-5" />
              <span>Working Hours & Shifts</span>
            </h2>
            {currentBranch && (
              <Badge variant="outline" className="text-2xs font-semibold">
                {currentBranch.name}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Weekly schedule and roster availability for this team member at the selected salon
            branch.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {branches.length > 1 && (
            <Select
              value={currentBranchId || ''}
              onValueChange={(value) => setSelectedBranchId(value)}
            >
              <SelectTrigger
                aria-label="Select branch location"
                className="h-9 min-w-[9.5rem] w-auto rounded-btn text-xs font-semibold gap-2 cursor-pointer"
              >
                <SelectValue placeholder="Select branch" />
              </SelectTrigger>
              <SelectContent align="end">
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id} className="text-xs font-medium">
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Button
            asChild
            variant="outline"
            size="sm"
            className="rounded-btn text-xs font-semibold h-9 px-3.5 gap-1.5 border-border hover:bg-surface-faded cursor-pointer"
          >
            <Link href="/partner/calendar">
              <Calendar className="h-3.5 w-3.5" />
              <span>Calendar</span>
            </Link>
          </Button>
        </div>
      </div>

      {!staffMemberId ? (
        <div className="flex items-start gap-3.5 p-5 rounded-card bg-surface-faded border border-border text-xs text-muted-foreground shadow-sm">
          <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-primary">Save Member First</p>
            <p className="leading-relaxed">
              Complete initial team member setup and save before configuring location-specific
              weekly shifts and roster hours.
            </p>
          </div>
        </div>
      ) : isLoading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-16 bg-surface-faded rounded-card" />
          <div className="h-16 bg-surface-faded rounded-card" />
          <div className="h-16 bg-surface-faded rounded-card" />
        </div>
      ) : isError ? (
        <div className="rounded-card border border-danger/30 bg-surface p-6 text-center space-y-3 shadow-sm">
          <p className="text-sm font-semibold text-primary">Unable to load shift schedule</p>
          <p className="text-xs text-muted-foreground">
            A network error occurred while loading work schedules.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="rounded-btn text-xs font-semibold h-8 px-4 gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Try again</span>
          </Button>
        </div>
      ) : !activeSchedule ? (
        <div className="rounded-card border border-border bg-surface p-8 text-center space-y-3 shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-faded mx-auto text-muted-foreground">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-primary">
              No active schedule at {currentBranch?.name || 'this location'}
            </p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Initialize a weekly schedule to configure working days and shift hours for online
              bookings.
            </p>
          </div>
          <Button
            type="button"
            onClick={handleInitializeSchedule}
            disabled={createScheduleMutation.isPending}
            className="rounded-btn text-xs font-semibold h-9 px-4 bg-primary text-primary-foreground gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              {createScheduleMutation.isPending ? 'Setting up…' : 'Set up weekly schedule'}
            </span>
          </Button>
        </div>
      ) : (
        <div className="rounded-card border border-border bg-surface overflow-hidden shadow-sm divide-y divide-border">
          {DAYS_OF_WEEK.map((day) => {
            const shift = (activeSchedule.shifts || []).find((s) => s.dayOfWeek === day.dayOfWeek);
            const isWorking = Boolean(shift);

            return (
              <div
                key={day.dayOfWeek}
                className="flex items-center justify-between p-4 text-xs hover:bg-surface-faded/50 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <span className="w-24 font-bold text-primary text-xs">{day.name}</span>
                  <Badge variant={isWorking ? 'outline' : 'secondary'} className="text-2xs">
                    {isWorking ? 'Working' : 'Day off'}
                  </Badge>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`font-mono text-xs ${isWorking ? 'text-primary font-medium' : 'text-muted-foreground'}`}
                  >
                    {isWorking && shift ? `${shift.startsAt} – ${shift.endsAt}` : 'Off'}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      openShiftModal(day.dayOfWeek, day.name, shift?.startsAt, shift?.endsAt)
                    }
                    className="text-xs font-semibold h-8 px-3 text-muted-foreground hover:text-primary rounded-btn cursor-pointer"
                  >
                    {isWorking ? 'Edit' : 'Add shift'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Shift Modal Dialog */}
      <Dialog open={Boolean(editingDay)} onOpenChange={(open) => !open && setEditingDay(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSaveShift}>
            <DialogHeader className="space-y-2.5">
              <div className="flex items-start gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input border border-border bg-surface-faded text-primary"
                  aria-hidden="true"
                >
                  <Clock className="h-5 w-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <DialogTitle className="text-base font-bold text-primary">
                    {editingDay ? `Shift for ${editingDay.name}` : 'Edit shift'}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                    Set working shift start and end times for{' '}
                    {currentBranch?.name || 'this location'}.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {dialogError && (
                <div className="p-3 rounded-input bg-danger-subtle text-danger text-xs font-medium border border-danger/30">
                  {dialogError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="shift-starts-at" className="text-xs font-semibold text-primary">
                    Start time <span className="text-danger">*</span>
                  </label>
                  <TimePicker
                    id="shift-starts-at"
                    value={startsAt}
                    onChange={(val) => setStartsAt(val)}
                    ariaLabel="Shift start time"
                    stepMinutes={15}
                    startHour={6}
                    endHour={23}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="shift-ends-at" className="text-xs font-semibold text-primary">
                    End time <span className="text-danger">*</span>
                  </label>
                  <TimePicker
                    id="shift-ends-at"
                    value={endsAt}
                    onChange={(val) => setEndsAt(val)}
                    ariaLabel="Shift end time"
                    stepMinutes={15}
                    startHour={6}
                    endHour={23}
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingDay(null)}
                className="rounded-btn text-xs font-semibold h-9 px-4 border-border cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={addShiftMutation.isPending}
                className="rounded-btn text-xs font-semibold h-9 px-4 bg-primary text-primary-foreground cursor-pointer"
              >
                {addShiftMutation.isPending ? 'Saving…' : 'Save shift'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

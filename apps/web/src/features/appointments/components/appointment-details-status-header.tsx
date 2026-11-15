'use client';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@salon/ui';
import {
  Ban,
  Calendar,
  CalendarX,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MapPin,
  MoreVertical,
  Play,
  RotateCcw,
  ThumbsUp,
  X,
} from 'lucide-react';
import type { AppointmentStatus } from '../types';
import { formatBranchDateDisplay, formatBranchTimeDisplay } from '../utils/branch-timezone';

interface AppointmentDetailsStatusHeaderProps {
  status: AppointmentStatus;
  startDate: Date;
  timeZone: string;
  isUpdatingStatus?: boolean;
  onStatusChange: (newStatus: AppointmentStatus) => void;
  onReschedule: () => void;
  onCancel: () => void;
  onClose: () => void;
}

const STATUS_DISPLAY_LABEL: Record<AppointmentStatus, string> = {
  confirmed: 'Booked',
  pending: 'Booked',
  checked_in: 'Arrived',
  in_progress: 'Started',
  completed: 'Completed',
  no_show: 'No-show',
  cancelled: 'Cancelled',
};

export function AppointmentDetailsStatusHeader({
  status,
  startDate,
  timeZone,
  isUpdatingStatus = false,
  onStatusChange,
  onReschedule,
  onCancel,
  onClose,
}: AppointmentDetailsStatusHeaderProps) {
  const currentLabel = STATUS_DISPLAY_LABEL[status] || 'Booked';
  const formattedDate = formatBranchDateDisplay(startDate, timeZone);
  const formattedTime = formatBranchTimeDisplay(startDate, timeZone);

  return (
    <div className="bg-surface text-primary px-4 py-3 shrink-0 flex items-center justify-between border-b border-border shadow-sm">
      {/* Left: Date & Time Info matching Fresha */}
      <div className="min-w-0 pr-2">
        <h3 className="text-sm md:text-base font-bold text-primary truncate">{formattedDate}</h3>
        <p className="text-3xs md:text-xs text-muted-foreground truncate">
          {formattedTime} • Single booking
        </p>
      </div>

      {/* Right: Status Pill Dropdown + Kebab Menu (MoreVertical) + Mobile Close */}
      <div className="flex items-center gap-1.5 shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUpdatingStatus}
              className="h-8 px-2.5 rounded-pill border-border bg-surface-faded hover:bg-surface text-primary text-xs font-bold gap-1.5 cursor-pointer shadow-sm transition-colors"
            >
              {isUpdatingStatus ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <>
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      status === 'cancelled' || status === 'no_show'
                        ? 'bg-danger'
                        : status === 'completed'
                          ? 'bg-gray-400'
                          : 'bg-primary'
                    }`}
                  />
                  <span>{currentLabel}</span>
                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                </>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuItem
              onClick={() => onStatusChange('confirmed')}
              className="cursor-pointer text-xs"
            >
              <Calendar className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
              <span>Booked</span>
              {(status === 'confirmed' || status === 'pending') && (
                <Check className="ml-auto h-3.5 w-3.5 text-primary" />
              )}
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={() => onStatusChange('confirmed')}
              className="cursor-pointer text-xs"
            >
              <ThumbsUp className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
              <span>Confirmed</span>
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={() => onStatusChange('checked_in')}
              className="cursor-pointer text-xs"
            >
              <MapPin className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
              <span>Arrived</span>
              {status === 'checked_in' && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={() => onStatusChange('in_progress')}
              className="cursor-pointer text-xs"
            >
              <Play className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
              <span>Started</span>
              {status === 'in_progress' && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={() => onStatusChange('completed')}
              className="cursor-pointer text-xs"
            >
              <CheckCircle2 className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
              <span>Completed</span>
              {status === 'completed' && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Kebab Menu (MoreVertical) for secondary actions */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Appointment options"
              className="p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={onReschedule} className="cursor-pointer text-xs">
              <RotateCcw className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
              <span>Reschedule appointment</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onStatusChange('no_show')}
              className="cursor-pointer text-xs text-danger focus:text-danger hover:bg-danger-subtle"
            >
              <Ban className="h-3.5 w-3.5 mr-2 text-danger" />
              <span>Mark as No-show</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={onCancel}
              className="cursor-pointer text-xs text-danger focus:text-danger hover:bg-danger-subtle"
            >
              <CalendarX className="h-3.5 w-3.5 mr-2 text-danger" />
              <span>Cancel appointment</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={onClose}
          className="md:hidden p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
          aria-label="Close details"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

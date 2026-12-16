'use client';

import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import { formatAppointmentMoney } from '../../utils/appointment-money';
import { formatDurationLabel } from './segment-timing';
import type { DraftSegment } from './types';

interface AppointmentSummarySegmentCardProps {
  segment: DraftSegment;
  currency?: string;
  onEditSegment: (segment: DraftSegment) => void;
  onRemoveSegment: (segmentId: string) => void;
  formatTime: (date: Date) => string;
}

export function AppointmentSummarySegmentCard({
  segment,
  currency,
  onEditSegment,
  onRemoveSegment,
  formatTime,
}: AppointmentSummarySegmentCardProps) {
  return (
    <div
      className={`rounded-card border transition-colors shadow-sm overflow-hidden ${
        segment.hasConflict
          ? 'border-danger/30 bg-danger-subtle'
          : 'border-border bg-surface hover:border-gray-300'
      }`}
    >
      {/* Conflict Notice Banner */}
      {segment.hasConflict && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-danger-subtle border-b border-danger/20 text-danger text-3xs font-bold">
          <AlertTriangle className="h-3 w-3 shrink-0 text-danger" />
          <span>Preliminary conflict: team member has an overlapping booking</span>
        </div>
      )}

      {/* Service Details Row matching Fresha */}
      <div className="flex items-center gap-2.5 p-3 group">
        <div className="w-1 self-stretch rounded-full bg-primary/40 group-hover:bg-primary transition-colors shrink-0" />
        <button
          type="button"
          onClick={() => onEditSegment(segment)}
          className="flex-1 min-w-0 cursor-pointer text-left bg-transparent border-0 p-0"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="truncate text-xs font-bold text-primary group-hover:underline">
              {segment.serviceName}
            </h4>
            <span className="text-xs font-bold text-primary shrink-0">
              {formatAppointmentMoney(segment.price, currency)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5 text-3xs text-muted-foreground truncate">
            <span>{formatTime(segment.startTime)}</span>
            <span>·</span>
            <span>{formatDurationLabel(segment.durationMinutes)}</span>
            <span>·</span>
            <span className="font-medium text-primary truncate">{segment.staffName}</span>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0 ml-1">
          <button
            type="button"
            onClick={() => onEditSegment(segment)}
            aria-label="Edit service"
            className="p-1.5 rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onRemoveSegment(segment.id)}
            aria-label="Remove service"
            className="p-1.5 rounded-full text-muted-foreground hover:text-danger hover:bg-danger-subtle transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Clock, X } from 'lucide-react';
import * as React from 'react';
import { cn } from '../lib/utils';
import { TimePickerDialog } from './time-picker-dialog';
import { format24hToDisplay, parseTimeTo24h } from './time-picker-helpers';

export { format24hToDisplay, parseTimeTo24h };

export interface TimePickerProps {
  value?: string | null; // e.g. "09:30" (24-hour HH:mm)
  onChange?: (timeString: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  stepMinutes?: number; // preserved for API compatibility
  startHour?: number; // preserved for API compatibility
  endHour?: number; // preserved for API compatibility
  ariaLabel?: string;
  showClear?: boolean;
  id?: string;
  align?: 'start' | 'end'; // preserved for API compatibility
}

export function TimePicker({
  value,
  onChange,
  placeholder = 'Select time...',
  className,
  disabled = false,
  ariaLabel = 'Choose time',
  showClear = true,
  id,
}: TimePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  const displayLabel = React.useMemo(() => {
    if (!value) return '';
    return format24hToDisplay(value);
  }, [value]);

  const handleClearInline = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange?.('');
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <DialogPrimitive.Root
      open={disabled ? false : isOpen}
      onOpenChange={(next) => {
        if (!disabled) setIsOpen(next);
      }}
    >
      <div
        className={cn(
          'flex h-10 max-sm:h-11 w-full min-w-0 items-center justify-between rounded-input border border-border bg-surface text-xs font-medium text-primary shadow-sm hover:border-gray-400 focus-within:border-primary transition-colors duration-150',
          disabled && 'cursor-not-allowed opacity-50 bg-surface-faded hover:border-border',
          className,
        )}
      >
        <DialogPrimitive.Trigger asChild disabled={disabled}>
          <button
            ref={triggerRef}
            id={id}
            type="button"
            disabled={disabled}
            aria-label={
              displayLabel
                ? `Open time options for ${ariaLabel}, ${displayLabel}`
                : `Open time options for ${ariaLabel}`
            }
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && !disabled) {
                e.preventDefault();
                setIsOpen(true);
              }
            }}
            className={cn(
              'flex h-full flex-1 min-w-0 items-center justify-between gap-2 rounded-input bg-transparent border-none pl-2.5 sm:pl-3 py-2 text-left text-xs font-medium touch-manipulation select-none cursor-pointer focus:outline-none disabled:cursor-not-allowed',
              displayLabel && !disabled && showClear ? 'pr-1' : 'pr-2.5 sm:pr-3',
            )}
          >
            <span
              className={cn(
                'truncate tabular-nums',
                displayLabel ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              {displayLabel || placeholder}
            </span>
            <Clock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </DialogPrimitive.Trigger>

        {displayLabel && !disabled && showClear && (
          <button
            type="button"
            onClick={handleClearInline}
            className="mr-1 inline-flex h-8 w-8 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-btn text-muted-foreground hover:bg-surface-faded hover:text-primary transition-colors touch-manipulation select-none cursor-pointer border-none bg-transparent"
            title="Clear time"
            aria-label={`Clear ${ariaLabel}`}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <TimePickerDialog
        isOpen={isOpen}
        value={value}
        ariaLabel={ariaLabel}
        showClear={showClear}
        onConfirm={(next24) => {
          onChange?.(next24);
          setIsOpen(false);
          triggerRef.current?.focus();
        }}
        onClear={() => {
          onChange?.('');
          setIsOpen(false);
          triggerRef.current?.focus();
        }}
        onCancel={() => {
          setIsOpen(false);
          triggerRef.current?.focus();
        }}
      />
    </DialogPrimitive.Root>
  );
}

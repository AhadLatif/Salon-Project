'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Clock, Keyboard } from 'lucide-react';
import * as React from 'react';
import { cn } from '../lib/utils';
import { Button } from './button';
import { DialogOverlay, DialogPortal } from './dialog';
import { TimePickerDial } from './time-picker-dial';
import { split24hTo12h, to24hString } from './time-picker-helpers';

export interface TimePickerDialogProps {
  isOpen: boolean;
  value?: string | null | undefined;
  ariaLabel: string;
  showClear: boolean;
  onConfirm: (next24h: string) => void;
  onClear: () => void;
  onCancel: () => void;
}

export function TimePickerDialog({
  isOpen,
  value,
  ariaLabel,
  showClear,
  onConfirm,
  onClear,
  onCancel,
}: TimePickerDialogProps) {
  const initialSplit = React.useMemo(() => split24hTo12h(value), [value]);
  const [hour12, setHour12] = React.useState(initialSplit.hour12);
  const [minute, setMinute] = React.useState(initialSplit.minute);
  const [period, setPeriod] = React.useState<'AM' | 'PM'>(initialSplit.period);
  const [dialField, setDialField] = React.useState<'hour' | 'minute'>('hour');
  const [entryMode, setEntryMode] = React.useState<'dial' | 'keyboard'>('dial');
  const [hourInput, setHourInput] = React.useState(String(initialSplit.hour12).padStart(2, '0'));
  const [minuteInput, setMinuteInput] = React.useState(
    String(initialSplit.minute).padStart(2, '0'),
  );
  const [keyboardError, setKeyboardError] = React.useState<string | null>(null);
  const hourInputRef = React.useRef<HTMLInputElement>(null);
  const minuteInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const next = split24hTo12h(value);
    setHour12(next.hour12);
    setMinute(next.minute);
    setPeriod(next.period);
    setHourInput(String(next.hour12).padStart(2, '0'));
    setMinuteInput(String(next.minute).padStart(2, '0'));
    setDialField('hour');
    setKeyboardError(null);
  }, [isOpen, value]);

  React.useEffect(() => {
    if (isOpen && entryMode === 'keyboard') {
      const frame = window.requestAnimationFrame(() => {
        hourInputRef.current?.focus();
        hourInputRef.current?.select();
      });
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [isOpen, entryMode]);

  const updateHour = (nextHour: number) => {
    setHour12(nextHour);
    setHourInput(String(nextHour).padStart(2, '0'));
    setKeyboardError(null);
  };

  const updateMinute = (nextMinute: number) => {
    setMinute(nextMinute);
    setMinuteInput(String(nextMinute).padStart(2, '0'));
    setKeyboardError(null);
  };

  const handleHourInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setHourInput(digits);
    const parsed = Number.parseInt(digits, 10);
    if (!digits || Number.isNaN(parsed) || parsed < 1 || parsed > 12) {
      setKeyboardError('Hour must be between 1 and 12');
      return;
    }
    setHour12(parsed);
    setKeyboardError(null);
    if (digits.length === 2 || raw.includes(':')) {
      minuteInputRef.current?.focus();
      minuteInputRef.current?.select();
    }
  };

  const handleMinuteInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setMinuteInput(digits);
    const parsed = Number.parseInt(digits, 10);
    if (!digits || Number.isNaN(parsed) || parsed < 0 || parsed > 59) {
      setKeyboardError('Minutes must be between 00 and 59');
      return;
    }
    setMinute(parsed);
    setKeyboardError(null);
  };

  const handleOk = () => {
    if (entryMode === 'keyboard') {
      const parsedHour = Number.parseInt(hourInput, 10);
      const parsedMin = Number.parseInt(minuteInput, 10);
      if (
        Number.isNaN(parsedHour) ||
        parsedHour < 1 ||
        parsedHour > 12 ||
        Number.isNaN(parsedMin) ||
        parsedMin < 0 ||
        parsedMin > 59
      ) {
        setKeyboardError('Enter a valid time (Hour 1–12, Minute 00–59)');
        return;
      }
      onConfirm(to24hString(parsedHour, parsedMin, period));
      return;
    }
    onConfirm(to24hString(hour12, minute, period));
  };

  const toggleEntryMode = () => {
    setKeyboardError(null);
    if (entryMode === 'dial') {
      setHourInput(String(hour12).padStart(2, '0'));
      setMinuteInput(String(minute).padStart(2, '0'));
      setEntryMode('keyboard');
    } else {
      setEntryMode('dial');
    }
  };

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        onOpenAutoFocus={(e) => {
          if (entryMode === 'dial') e.preventDefault();
        }}
        className="fixed inset-0 z-50 m-auto h-fit grid w-[min(21rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain gap-3.5 sm:gap-4 rounded-modal border border-border bg-surface p-4 sm:p-6 shadow-lg data-[state=open]:animate-dialog-content-in data-[state=closed]:animate-dialog-content-out outline-none"
      >
        <div className="flex items-center justify-between gap-2">
          <DialogPrimitive.Title className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {entryMode === 'dial' ? 'Select time' : 'Enter time'}
          </DialogPrimitive.Title>
          {ariaLabel !== 'Choose time' && (
            <span className="text-2xs font-medium text-muted-foreground truncate">{ariaLabel}</span>
          )}
        </div>
        <DialogPrimitive.Description className="sr-only">
          Choose hour, minute, and period for {ariaLabel}.
        </DialogPrimitive.Description>

        {/* Material 3 Segmented Time Header & Vertical AM/PM Toggle */}
        <div className="grid grid-cols-[1fr_auto_1fr_auto] items-start gap-2">
          {entryMode === 'dial' ? (
            <>
              <button
                type="button"
                onClick={() => setDialField('hour')}
                aria-label="Select hour"
                aria-pressed={dialField === 'hour'}
                className={cn(
                  'flex h-14 sm:h-16 w-full items-center justify-center rounded-input text-2xl sm:text-3xl font-bold tabular-nums transition-colors duration-150 touch-manipulation select-none cursor-pointer border',
                  dialField === 'hour'
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-surface-faded text-primary hover:bg-gray-200',
                )}
              >
                {String(hour12).padStart(2, '0')}
              </button>
              <span
                aria-hidden="true"
                className="flex h-14 sm:h-16 items-center justify-center text-2xl sm:text-3xl font-bold text-primary select-none px-0.5"
              >
                :
              </span>
              <button
                type="button"
                onClick={() => setDialField('minute')}
                aria-label="Select minute"
                aria-pressed={dialField === 'minute'}
                className={cn(
                  'flex h-14 sm:h-16 w-full items-center justify-center rounded-input text-2xl sm:text-3xl font-bold tabular-nums transition-colors duration-150 touch-manipulation select-none cursor-pointer border',
                  dialField === 'minute'
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-surface-faded text-primary hover:bg-gray-200',
                )}
              >
                {String(minute).padStart(2, '0')}
              </button>
            </>
          ) : (
            <>
              <div>
                <input
                  ref={hourInputRef}
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="next"
                  autoComplete="off"
                  maxLength={2}
                  aria-label="Hour"
                  value={hourInput}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => handleHourInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      minuteInputRef.current?.focus();
                      minuteInputRef.current?.select();
                    }
                  }}
                  className="h-14 sm:h-16 w-full min-w-0 rounded-input border border-border bg-surface-faded focus:bg-surface text-center text-2xl sm:text-3xl font-bold tabular-nums text-primary transition-colors"
                />
                <span className="mt-1.5 block text-2xs font-medium text-muted-foreground">
                  Hour
                </span>
              </div>
              <span
                aria-hidden="true"
                className="flex h-14 sm:h-16 items-center justify-center text-2xl sm:text-3xl font-bold text-primary select-none px-0.5"
              >
                :
              </span>
              <div>
                <input
                  ref={minuteInputRef}
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="done"
                  autoComplete="off"
                  maxLength={2}
                  aria-label="Minute"
                  value={minuteInput}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => handleMinuteInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleOk();
                    }
                  }}
                  className="h-14 sm:h-16 w-full min-w-0 rounded-input border border-border bg-surface-faded focus:bg-surface text-center text-2xl sm:text-3xl font-bold tabular-nums text-primary transition-colors"
                />
                <span className="mt-1.5 block text-2xs font-medium text-muted-foreground">
                  Minute
                </span>
              </div>
            </>
          )}

          <fieldset
            aria-label="AM or PM"
            className="flex flex-col h-14 sm:h-16 w-12 shrink-0 rounded-input border border-border overflow-hidden bg-surface p-0 m-0"
          >
            <legend className="sr-only">AM or PM</legend>
            <button
              type="button"
              onClick={() => setPeriod('AM')}
              aria-pressed={period === 'AM'}
              className={cn(
                'flex-1 text-xs font-bold transition-colors duration-150 touch-manipulation cursor-pointer select-none',
                period === 'AM'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-surface-faded hover:text-primary',
              )}
            >
              AM
            </button>
            <div className="h-px bg-border shrink-0" />
            <button
              type="button"
              onClick={() => setPeriod('PM')}
              aria-pressed={period === 'PM'}
              className={cn(
                'flex-1 text-xs font-bold transition-colors duration-150 touch-manipulation cursor-pointer select-none',
                period === 'PM'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-surface-faded hover:text-primary',
              )}
            >
              PM
            </button>
          </fieldset>
        </div>

        {keyboardError && entryMode === 'keyboard' && (
          <p role="alert" className="text-xs font-medium text-danger">
            {keyboardError}
          </p>
        )}

        {entryMode === 'dial' && (
          <TimePickerDial
            dialField={dialField}
            hour12={hour12}
            minute={minute}
            onChangeHour={updateHour}
            onChangeMinute={updateMinute}
            onAdvanceToMinute={() => setDialField('minute')}
          />
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleEntryMode}
              aria-label={
                entryMode === 'dial' ? 'Switch to text input mode' : 'Switch to clock dial mode'
              }
              title={entryMode === 'dial' ? 'Enter time manually' : 'Use clock dial'}
              className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-btn text-muted-foreground hover:bg-surface-faded hover:text-primary transition-colors touch-manipulation select-none cursor-pointer"
            >
              {entryMode === 'dial' ? (
                <Keyboard className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Clock className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            {showClear && Boolean(value) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClear}
                className="rounded-btn h-10 sm:h-9 px-3 text-xs font-semibold text-muted-foreground hover:text-primary touch-manipulation cursor-pointer"
              >
                Clear
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancel}
              className="rounded-btn h-10 sm:h-9 px-4 text-xs font-semibold border-border touch-manipulation cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleOk}
              className="rounded-btn h-10 sm:h-9 px-5 text-xs font-semibold bg-primary text-primary-foreground shadow-sm hover:bg-gray-800 touch-manipulation cursor-pointer"
            >
              OK
            </Button>
          </div>
        </div>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

'use client';

import * as React from 'react';
import { cn } from '../lib/utils';
import {
  CLOCK_CENTER,
  CLOCK_HOURS,
  CLOCK_LABEL_RADIUS,
  CLOCK_MINUTES,
  CLOCK_SIZE,
  getAngleValue,
  getDialPoint,
} from './time-picker-helpers';

export interface TimePickerDialProps {
  dialField: 'hour' | 'minute';
  hour12: number;
  minute: number;
  onChangeHour: (nextHour: number) => void;
  onChangeMinute: (nextMinute: number) => void;
  onAdvanceToMinute: () => void;
}

export function TimePickerDial({
  dialField,
  hour12,
  minute,
  onChangeHour,
  onChangeMinute,
  onAdvanceToMinute,
}: TimePickerDialProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const isDraggingRef = React.useRef(false);

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const picked = getAngleValue(clientX - cx, clientY - cy, dialField);
    if (dialField === 'hour') {
      onChangeHour(picked);
    } else {
      onChangeMinute(picked);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    updateFromClientPoint(e.clientX, e.clientY);
    if (dialField === 'hour') {
      onAdvanceToMinute();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const delta =
      e.key === 'ArrowUp' || e.key === 'ArrowRight'
        ? 1
        : e.key === 'ArrowDown' || e.key === 'ArrowLeft'
          ? -1
          : 0;
    if (delta === 0) return;
    e.preventDefault();
    if (dialField === 'hour') {
      onChangeHour(((hour12 - 1 + delta + 12) % 12) + 1);
    } else {
      onChangeMinute((minute + delta + 60) % 60);
    }
  };

  const activeFraction12 = dialField === 'hour' ? hour12 % 12 : minute / 5;
  const handPoint = getDialPoint(activeFraction12, CLOCK_LABEL_RADIUS);
  const minuteOffFive = dialField === 'minute' && minute % 5 !== 0;

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label={dialField === 'hour' ? 'Hour clock dial' : 'Minute clock dial'}
      aria-valuemin={dialField === 'hour' ? 1 : 0}
      aria-valuemax={dialField === 'hour' ? 12 : 59}
      aria-valuenow={dialField === 'hour' ? hour12 : minute}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        isDraggingRef.current = false;
      }}
      className="mx-auto my-0.5 sm:my-1 w-[216px] h-[216px] sm:w-[240px] sm:h-[240px] touch-none select-none cursor-pointer active:cursor-grabbing rounded-full outline-none"
    >
      <svg viewBox={`0 0 ${CLOCK_SIZE} ${CLOCK_SIZE}`} className="w-full h-full" aria-hidden="true">
        <circle
          cx={CLOCK_CENTER}
          cy={CLOCK_CENTER}
          r={CLOCK_CENTER - 4}
          className="fill-surface-faded stroke-border"
          strokeWidth={1}
        />
        <line
          x1={CLOCK_CENTER}
          y1={CLOCK_CENTER}
          x2={handPoint.x}
          y2={handPoint.y}
          className="stroke-primary"
          strokeWidth={2}
        />
        <circle cx={CLOCK_CENTER} cy={CLOCK_CENTER} r={4} className="fill-primary" />
        <circle cx={handPoint.x} cy={handPoint.y} r={18} className="fill-primary" />
        {minuteOffFive && (
          <circle cx={handPoint.x} cy={handPoint.y} r={2.5} className="fill-primary-foreground" />
        )}

        {dialField === 'hour'
          ? CLOCK_HOURS.map((hr, idx) => {
              const pos = getDialPoint(idx);
              const isSelected = hr === hour12;
              return (
                <text
                  key={hr}
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={cn(
                    'text-xs tabular-nums pointer-events-none select-none',
                    isSelected ? 'fill-primary-foreground font-bold' : 'fill-primary font-medium',
                  )}
                >
                  {hr}
                </text>
              );
            })
          : CLOCK_MINUTES.map((min, idx) => {
              const pos = getDialPoint(idx);
              const isSelected = min === minute;
              return (
                <text
                  key={min}
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={cn(
                    'text-xs tabular-nums pointer-events-none select-none',
                    isSelected ? 'fill-primary-foreground font-bold' : 'fill-primary font-medium',
                  )}
                >
                  {String(min).padStart(2, '0')}
                </text>
              );
            })}
      </svg>
    </div>
  );
}

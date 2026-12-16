import { type KeyboardEvent, useState } from 'react';
import { formatInBranchZone } from '../utils/branch-timezone';
import { CALENDAR_SLOT_MINUTES, resolveSlotFromOffsetY } from '../utils/calendar-grid-math';
import type { CalendarRange } from '../utils/calendar-range';

const keyboardDirections = new Map([
  ['ArrowUp', -1],
  ['ArrowDown', 1],
  ['Home', -Infinity],
  ['End', Infinity],
]);

export function useCalendarKeyboardSlot(range: CalendarRange, timeZone: string) {
  const [selection, setSelection] = useState<{ columnId: string; offset: number } | null>(null);
  const first = resolveSlotFromOffsetY(0, range);
  const last = resolveSlotFromOffsetY(Number.MAX_SAFE_INTEGER, range);
  const now = formatInBranchZone(new Date(Date.now() - 5 * 60 * 1000), timeZone);

  function bounds(date: string) {
    if (date < now.dateStr) return null;

    const minutesFromStart = (now.hour - first.hour) * 60 + now.minute + 1;
    const firstOffset =
      date === now.dateStr
        ? Math.max(0, Math.ceil(minutesFromStart / CALENDAR_SLOT_MINUTES) * first.heightPx)
        : 0;
    return firstOffset <= last.topPx ? { firstOffset, lastOffset: last.topPx } : null;
  }

  function selectedSlot(columnId: string, date: string) {
    const limits = bounds(date);
    if (!limits) return null;
    const offset = selection?.columnId === columnId ? selection.offset : limits.firstOffset;
    return resolveSlotFromOffsetY(Math.max(limits.firstOffset, offset), range);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, columnId: string, date: string) {
    const direction = keyboardDirections.get(event.key);
    if (direction === undefined) return;
    event.preventDefault();
    const limits = bounds(date);
    const slot = selectedSlot(columnId, date);
    if (!limits || !slot) return;
    const offset = Math.min(
      limits.lastOffset,
      Math.max(limits.firstOffset, slot.topPx + direction * slot.heightPx),
    );
    setSelection({ columnId, offset });

    const viewport = event.currentTarget.closest('[data-calendar-scroll]');
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const top = event.currentTarget.getBoundingClientRect().top + offset;
    if (top < rect.top + 72) viewport.scrollTop += top - rect.top - 72;
    if (top + slot.heightPx > rect.bottom) viewport.scrollTop += top + slot.heightPx - rect.bottom;
  }

  function focusColumn(columnId: string, date: string) {
    const slot = selectedSlot(columnId, date);
    if (slot) setSelection({ columnId, offset: slot.topPx });
  }

  return {
    selection,
    selectedSlot,
    focusColumn,
    onKeyDown,
    clearSelection: () => setSelection(null),
  };
}

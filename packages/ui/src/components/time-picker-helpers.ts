export const CLOCK_SIZE = 240;
export const CLOCK_CENTER = 120;
export const CLOCK_LABEL_RADIUS = 86;
export const CLOCK_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
export const CLOCK_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

export function format24hToDisplay(timeValue: string): string {
  const parts = timeValue.split(':').map(Number);
  const hh = parts[0];
  const mm = parts[1];
  if (hh === undefined || mm === undefined || Number.isNaN(hh) || Number.isNaN(mm)) {
    return timeValue;
  }
  const d = new Date(2000, 0, 1, hh, mm, 0, 0);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function parseTimeTo24h(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Strict 24h: HH:mm (e.g. "09:30", "9:30", "18:00")
  const match24 = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (match24) {
    const hh = match24[1]?.padStart(2, '0');
    const mm = match24[2];
    return `${hh}:${mm}`;
  }

  // 2. 12h with AM/PM: e.g. "9:30 AM", "2:15pm", "9am", "11 pm"
  const match12 = /^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)$/i.exec(trimmed);
  if (match12) {
    let hour = parseInt(match12[1] ?? '0', 10);
    const min = match12[2] ?? '00';
    const meridiem = (match12[3] ?? '').toLowerCase();
    if (hour < 1 || hour > 12) return null;
    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${min}`;
  }

  // 3. Plain hour integer: e.g. "9" -> "09:00", "14" -> "14:00"
  const matchHour = /^(\d{1,2})$/.exec(trimmed);
  if (matchHour) {
    const hour = parseInt(matchHour[1] ?? '0', 10);
    if (hour >= 0 && hour <= 23) {
      return `${String(hour).padStart(2, '0')}:00`;
    }
  }

  return null;
}

export function split24hTo12h(timeValue?: string | null): {
  hour12: number;
  minute: number;
  period: 'AM' | 'PM';
} {
  if (timeValue && /^([01]?\d|2[0-3]):([0-5]\d)$/.test(timeValue.trim())) {
    const [hhRaw = '9', mmRaw = '0'] = timeValue.trim().split(':');
    const hh = Number.parseInt(hhRaw, 10);
    const minute = Number.parseInt(mmRaw, 10);
    const period: 'AM' | 'PM' = hh >= 12 ? 'PM' : 'AM';
    const mod12 = hh % 12;
    return {
      hour12: mod12 === 0 ? 12 : mod12,
      minute,
      period,
    };
  }
  return { hour12: 9, minute: 0, period: 'AM' };
}

export function to24hString(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  const safeHour12 = Math.min(12, Math.max(1, hour12));
  const safeMinute = Math.min(59, Math.max(0, minute));
  let hh = safeHour12 % 12;
  if (period === 'PM') {
    hh += 12;
  }
  return `${String(hh).padStart(2, '0')}:${String(safeMinute).padStart(2, '0')}`;
}

export function getDialPoint(
  stepFraction12: number,
  radius: number = CLOCK_LABEL_RADIUS,
): { x: number; y: number } {
  const rad = ((stepFraction12 * 30 - 90) * Math.PI) / 180;
  return {
    x: Math.round((CLOCK_CENTER + radius * Math.cos(rad)) * 100) / 100,
    y: Math.round((CLOCK_CENTER + radius * Math.sin(rad)) * 100) / 100,
  };
}

export function getAngleValue(dx: number, dy: number, field: 'hour' | 'minute'): number {
  const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
  if (field === 'hour') {
    const sector = Math.round(deg / 30) % 12;
    return sector === 0 ? 12 : sector;
  }
  return Math.round(deg / 6) % 60;
}

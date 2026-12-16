import { describe, expect, it } from 'vitest';
import { createPreviewDays, getPreviewService } from './booking-preview-data';

describe('booking preview data', () => {
  it('starts tomorrow in the studio time zone, when Lahore rolls over before UTC', () => {
    const days = createPreviewDays(new Date('2026-12-16T19:30:00Z'));
    expect(days).toHaveLength(7);
    expect(days[0]?.key).toBe('2026-12-18');
    expect(days[2]?.times).toEqual([]);
    expect(days[6]?.key).toBe('2026-12-24');
  });

  it('uses contiguous calendar dates through the end of the year', () => {
    const days = createPreviewDays(new Date('2026-12-31T19:00:00Z'));
    expect(days[0]?.key).toBe('2027-01-02');
    expect(days[6]?.key).toBe('2027-01-08');
  });

  it('accepts only a single service belonging to the selected studio', () => {
    const services = ['Haircut', 'Colour'];
    expect(getPreviewService(services, 'Colour')).toBe('Colour');
    expect(getPreviewService(services, 'Facial')).toBeNull();
    expect(getPreviewService(services, ['Haircut', 'Colour'])).toBeNull();
    expect(getPreviewService(services, undefined)).toBeNull();
  });
});

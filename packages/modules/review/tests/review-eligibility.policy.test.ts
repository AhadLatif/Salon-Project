import { expect, it } from 'vitest';
import { ownsVisit, withinReviewWindow } from '../src/domain/policies/review-eligibility.policy.js';

const now = new Date('2026-12-30T12:00:00Z');
it('accepts completion through 30 elapsed days with small clock-skew tolerance', () => {
  const windowMs = 30 * 86400000;
  const skewMs = 5 * 60 * 1000;
  for (const age of [-skewMs, -30_000, 0, 29 * 86400000, windowMs])
    expect(withinReviewWindow(new Date(now.getTime() - age), now)).toBe(true);
  for (const age of [-(skewMs + 1), -10 * 60 * 1000, windowMs + 1, 31 * 86400000])
    expect(withinReviewWindow(new Date(now.getTime() - age), now)).toBe(false);
  expect(withinReviewWindow(null, now)).toBe(false);
});
it('requires an active profile linked to this account', () => {
  expect(ownsVisit({ status: 'active', userId: 'me' }, 'me')).toBe(true);
  for (const customer of [
    null,
    { status: 'active', userId: null },
    { status: 'active', userId: 'other' },
    { status: 'blocked', userId: 'me' },
    { status: 'archived', userId: 'me' },
  ])
    expect(ownsVisit(customer, 'me')).toBe(false);
});

const REVIEW_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000;

export function ownsVisit(
  customer: { status: string; userId: string | null } | null,
  userId: string,
) {
  return customer?.status === 'active' && customer.userId === userId;
}
export function withinReviewWindow(completedAt: Date | null, now: Date) {
  if (!completedAt) return false;
  const elapsed = now.getTime() - completedAt.getTime();
  return elapsed >= -CLOCK_SKEW_TOLERANCE_MS && elapsed <= REVIEW_WINDOW_MS;
}

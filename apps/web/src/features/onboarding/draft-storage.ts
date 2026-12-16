export const LEGACY_ONBOARDING_DRAFT_KEY = 'salon_onboarding_draft_v1';
export const ONBOARDING_DRAFT_PREFIX = 'salon_onboarding_draft:';

export function discardOnboardingDrafts() {
  try {
    window.localStorage.removeItem(LEGACY_ONBOARDING_DRAFT_KEY);
  } catch {
    // Storage can be unavailable in private browsing.
  }

  try {
    const storage = window.sessionStorage;
    for (const key of Object.keys(storage)) {
      if (key.startsWith(ONBOARDING_DRAFT_PREFIX)) storage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

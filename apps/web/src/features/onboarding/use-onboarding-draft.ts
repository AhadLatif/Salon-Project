'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LEGACY_ONBOARDING_DRAFT_KEY } from './draft-storage';
import type { OnboardingFormData } from './types';

interface DraftPayload {
  version: 1;
  currentStep: number;
  formData: OnboardingFormData;
}

function parseDraft(raw: string | null): DraftPayload | null {
  if (!raw) return null;
  const draft = JSON.parse(raw) as DraftPayload;
  return draft?.version === 1 && Number.isFinite(draft.currentStep) && draft.formData
    ? draft
    : null;
}

// Owner and flow are part of the key. The wizard remounts when either changes.
export function useOnboardingDraft(storageKey: string, initialFormData: OnboardingFormData) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState(initialFormData);
  const [isHydrated, setIsHydrated] = useState(false);
  const cleared = useRef(false);
  const email = initialFormData.business.email;

  useEffect(() => {
    try {
      let draft = parseDraft(window.sessionStorage.getItem(storageKey));
      if (!draft && email) {
        const legacy = parseDraft(window.localStorage.getItem(LEGACY_ONBOARDING_DRAFT_KEY));
        if (legacy?.formData.business?.email?.toLowerCase() === email.toLowerCase()) {
          draft = legacy;
          window.sessionStorage.setItem(storageKey, JSON.stringify(legacy));
          window.localStorage.removeItem(LEGACY_ONBOARDING_DRAFT_KEY);
        }
      }

      if (draft) {
        const saved = draft.formData;
        setFormData((prev) => ({
          ...prev,
          ...saved,
          business: { ...prev.business, ...saved.business },
          branch: { ...prev.branch, ...saved.branch },
        }));
        setCurrentStep(Math.min(Math.max(Math.trunc(draft.currentStep), 1), 5));
      }
    } catch {
      // An invalid or unavailable draft leaves the initial values usable.
    } finally {
      setIsHydrated(true);
    }
  }, [storageKey, email]);

  // Persist the same committed step and field values before the browser paints.
  useLayoutEffect(() => {
    if (!isHydrated || cleared.current) return;
    try {
      const payload: DraftPayload = { version: 1, currentStep, formData };
      window.sessionStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // The current wizard can continue when storage is unavailable.
    }
  }, [currentStep, formData, isHydrated, storageKey]);

  function clearDraft() {
    cleared.current = true;
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Storage can be unavailable in private browsing.
    }
  }

  return { currentStep, setCurrentStep, formData, setFormData, isHydrated, clearDraft };
}

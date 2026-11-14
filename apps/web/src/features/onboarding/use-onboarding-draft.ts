'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { OnboardingFormData } from './types';

const STORAGE_KEY = 'salon_onboarding_draft_v1';
const SYNC_DEBOUNCE_MS = 350;

interface DraftPayload {
  version: 1;
  savedAt: number;
  currentStep: number;
  formData: OnboardingFormData;
}

export function useOnboardingDraft(initialFormData: OnboardingFormData) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<OnboardingFormData>(initialFormData);
  const [isHydrated, setIsHydrated] = useState(false);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const latestDraftRef = useRef<{ currentStep: number; formData: OnboardingFormData }>({
    currentStep,
    formData,
  });

  // Keep latest ref up-to-date for immediate flushes and unmount/visibility changes
  useEffect(() => {
    latestDraftRef.current = { currentStep, formData };
  }, [currentStep, formData]);

  // Synchronous write helper with error safety
  const writeToStorage = useCallback((step: number, data: OnboardingFormData) => {
    if (typeof window === 'undefined') return;
    try {
      const payload: DraftPayload = {
        version: 1,
        savedAt: Date.now(),
        currentStep: step,
        formData: data,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      // Silently handle quota exceeded or storage disabled in private browsing
      console.warn('[OnboardingDraft] Failed to persist draft to localStorage', err);
    }
  }, []);

  // Hydrate from localStorage once on client mount
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: DraftPayload = JSON.parse(raw);
        if (parsed?.version === 1 && parsed?.formData && typeof parsed.currentStep === 'number') {
          // Merge with initialFormData to ensure schema changes don't break existing drafts
          setFormData((prev) => ({
            ...prev,
            ...parsed.formData,
            business: {
              ...prev.business,
              ...parsed.formData.business,
            },
            branch: {
              ...prev.branch,
              ...parsed.formData.branch,
            },
          }));
          setCurrentStep(Math.min(Math.max(parsed.currentStep, 1), 5));
        }
      }
    } catch (err) {
      console.warn('[OnboardingDraft] Failed to parse existing draft from localStorage', err);
    } finally {
      setIsHydrated(true);
    }
  }, []);

  // Debounced auto-save on any change to currentStep or formData
  useEffect(() => {
    if (!isHydrated) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      writeToStorage(currentStep, formData);
    }, SYNC_DEBOUNCE_MS);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [currentStep, formData, isHydrated, writeToStorage]);

  // Flush immediately on step change or explicit request
  const goToStep = useCallback(
    (step: number) => {
      setCurrentStep(step);
      writeToStorage(step, latestDraftRef.current.formData);
    },
    [writeToStorage],
  );

  // Clear draft upon successful launch
  const clearDraft = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore cleanup error
    }
  }, []);

  return {
    currentStep,
    setCurrentStep: goToStep,
    formData,
    setFormData,
    isHydrated,
    clearDraft,
  };
}

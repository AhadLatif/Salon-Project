import { toast } from 'sonner';

/**
 * Standard feedback helper for unbuilt features (F-13 / F-15).
 * Prevents shipping interactive-looking controls with no backend support.
 */
export function comingSoon(featureName: string, description?: string) {
  toast.info(`${featureName} is coming soon`, {
    description: description || 'This feature is currently in active development.',
  });
}

export function ComingSoonBadge(_props?: { className?: string }) {
  return null;
}

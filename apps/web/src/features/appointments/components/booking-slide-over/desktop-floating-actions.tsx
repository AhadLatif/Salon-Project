'use client';

import { Crosshair, Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { toast } from 'sonner';

interface DesktopFloatingActionsProps {
  onClose: () => void;
  onMinimize?: () => void;
  onToggleExpand?: () => void;
  isExpanded?: boolean;
}

export function DesktopFloatingActions({
  onClose,
  onMinimize,
  onToggleExpand,
  isExpanded = false,
}: DesktopFloatingActionsProps) {
  return (
    <div className="hidden md:flex flex-col items-center gap-2.5 absolute -left-12 top-5 z-50">
      {/* 1. Close Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close booking flyout"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border cursor-pointer transition-colors"
      >
        <X className="h-4 w-4" />
      </button>

      {/* 2. Minimize Button */}
      {onMinimize && (
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Minimize draft booking"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border cursor-pointer transition-colors"
        >
          <Minus className="h-4 w-4" />
        </button>
      )}

      {/* 3. Maximize / Shrink Toggle Button */}
      {onToggleExpand && (
        <button
          type="button"
          onClick={onToggleExpand}
          aria-label={isExpanded ? 'Collapse panel width' : 'Expand panel width'}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border cursor-pointer transition-colors"
        >
          {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      )}

      {/* 4. Target / Current Slot Focus Button */}
      <button
        type="button"
        onClick={() => toast.info('Aligned with current time slot')}
        aria-label="Target slot"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-primary shadow-md hover:bg-surface-faded border border-border cursor-pointer transition-colors"
      >
        <Crosshair className="h-4 w-4" />
      </button>
    </div>
  );
}

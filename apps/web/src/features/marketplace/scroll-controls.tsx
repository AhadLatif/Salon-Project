import { Button } from '@salon/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import s from './scroll-controls.module.css';

export function ScrollControls({
  id,
  previousLabel,
  nextLabel,
  canGoBack,
  canGoForward,
  onMove,
}: {
  id: string;
  previousLabel: string;
  nextLabel: string;
  canGoBack: boolean;
  canGoForward: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  return (
    <div className={s.controls}>
      <Button
        type="button"
        size="icon"
        variant="outline"
        aria-label={previousLabel}
        aria-controls={id}
        disabled={!canGoBack}
        onClick={() => onMove(-1)}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="outline"
        aria-label={nextLabel}
        aria-controls={id}
        disabled={!canGoForward}
        onClick={() => onMove(1)}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </Button>
    </div>
  );
}

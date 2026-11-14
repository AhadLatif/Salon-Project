'use client';

import * as React from 'react';
import { cn } from '../lib/utils';

export interface SegmentedControlOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
  badge?: React.ReactNode;
  ariaLabel?: string;
}

export interface SegmentedControlProps<T extends string = string> {
  options: readonly SegmentedControlOption<T>[] | SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'default' | 'primary';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
  name?: string;
  disabled?: boolean;
  'aria-label'?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  variant = 'default',
  size = 'sm',
  fullWidth = false,
  className,
  name,
  disabled = false,
  'aria-label': ariaLabel,
}: SegmentedControlProps<T>) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const buttonRefs = React.useRef<Map<T, HTMLButtonElement>>(new Map());

  const [indicator, setIndicator] = React.useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const [isMounted, setIsMounted] = React.useState(false);

  // Position indicator over the currently selected option
  const updateIndicator = React.useCallback(() => {
    const container = containerRef.current;
    const button = buttonRefs.current.get(value);
    if (!container || !button) return;

    const containerRect = container.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();

    const left = buttonRect.left - containerRect.left;
    const width = buttonRect.width;

    setIndicator({
      left,
      width,
      ready: true,
    });
  }, [value]);

  React.useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator]);

  React.useEffect(() => {
    setIsMounted(true);

    const container = containerRef.current;
    if (!container) return;

    // Reposition when container resizes (e.g. sidebar collapse, window resize)
    const resizeObserver = new ResizeObserver(() => {
      updateIndicator();
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [updateIndicator]);

  // Keyboard navigation for accessibility
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    const enabledOptions = options.filter((o) => !o.disabled && !disabled);
    const currentIndex = enabledOptions.findIndex((o) => o.value === value);

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIndex = (currentIndex + 1) % enabledOptions.length;
      const nextOption = enabledOptions[nextIndex];
      if (nextOption) {
        onChange(nextOption.value);
        buttonRefs.current.get(nextOption.value)?.focus();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIndex = (currentIndex - 1 + enabledOptions.length) % enabledOptions.length;
      const prevOption = enabledOptions[prevIndex];
      if (prevOption) {
        onChange(prevOption.value);
        buttonRefs.current.get(prevOption.value)?.focus();
      }
    }
  };

  // guard-allow: no-style-attribute — runtime translateX and width for sliding pill indicator
  const indicatorStyle = {
    transform: `translateX(${indicator.left}px)`,
    width: `${indicator.width}px`,
    opacity: indicator.ready ? 1 : 0,
    transitionProperty: isMounted ? 'transform, width' : 'none',
    transitionDuration: '200ms',
    transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
  };

  const isPrimary = variant === 'primary';
  const isSm = size === 'sm';

  return (
    <div
      ref={containerRef}
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex items-center rounded-pill bg-surface-faded border border-border select-none',
        isSm ? 'p-0.5' : 'p-1',
        fullWidth && 'w-full flex',
        disabled && 'opacity-60 pointer-events-none',
        className,
      )}
    >
      {/* Sliding Active Pill Indicator */}
      <span
        aria-hidden="true"
        // guard-allow: no-style-attribute — runtime translateX and width for sliding pill indicator
        style={indicatorStyle}
        className={cn(
          'pointer-events-none absolute left-0 rounded-pill shadow-sm will-change-[transform,width]',
          isSm ? 'top-0.5 bottom-0.5' : 'top-1 bottom-1',
          isPrimary ? 'bg-primary' : 'bg-surface',
        )}
      />

      {/* Option Buttons */}
      {options.map((option) => {
        const isSelected = option.value === value;
        const Icon = option.icon;
        const isOptionDisabled = disabled || option.disabled;

        return (
          <button
            key={option.value}
            ref={(node) => {
              if (node) {
                buttonRefs.current.set(option.value, node);
              } else {
                buttonRefs.current.delete(option.value);
              }
            }}
            type="button"
            role="radio"
            name={name}
            aria-checked={isSelected}
            aria-label={option.ariaLabel}
            disabled={isOptionDisabled}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => {
              if (!isOptionDisabled && !isSelected) {
                onChange(option.value);
              }
            }}
            onKeyDown={handleKeyDown}
            className={cn(
              'relative z-10 inline-flex items-center justify-center gap-1.5 rounded-pill font-medium cursor-pointer transition-colors duration-150',
              isSm ? 'px-3 py-1 text-xs' : 'px-4 py-1.5 text-xs',
              fullWidth && 'flex-1',
              // Active text vs Inactive text colors
              isSelected
                ? isPrimary
                  ? 'text-primary-foreground font-semibold'
                  : 'text-primary font-semibold'
                : isPrimary
                  ? 'text-muted-foreground hover:text-primary'
                  : 'text-gray-500 hover:text-primary',
              isOptionDisabled && 'opacity-50 cursor-not-allowed',
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
              <span>{option.label}</span>
              {option.badge}
            </span>
          </button>
        );
      })}
    </div>
  );
}

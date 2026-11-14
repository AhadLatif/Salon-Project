'use client';

import { Check } from 'lucide-react';
import * as React from 'react';
import { cn } from '../lib/utils';

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  onCheckedChange?: (checked: boolean) => void;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  (
    { className, checked, defaultChecked, disabled, onChange, onCheckedChange, id, ...props },
    ref,
  ) => {
    const isControlled = checked !== undefined;
    const [internalChecked, setInternalChecked] = React.useState<boolean>(Boolean(defaultChecked));

    const isChecked = isControlled ? Boolean(checked) : internalChecked;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) return;
      if (!isControlled) {
        setInternalChecked(e.target.checked);
      }
      onChange?.(e);
      onCheckedChange?.(e.target.checked);
    };

    return (
      <span className={cn('relative inline-flex items-center justify-center shrink-0', className)}>
        <input
          type="checkbox"
          id={id}
          ref={ref}
          checked={isChecked}
          disabled={disabled}
          onChange={handleChange}
          className="peer absolute inset-0 z-10 h-full w-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
          {...props}
        />
        <span
          aria-hidden="true"
          className={cn(
            'flex h-4.5 w-4.5 items-center justify-center rounded-xs border transition-[border-color,background-color,box-shadow,transform] duration-120 ease-out select-none shadow-sm active:scale-95',
            isChecked
              ? 'bg-primary border-primary text-primary-foreground'
              : 'bg-surface border-border hover:border-gray-400 peer-focus-visible:border-primary',
            disabled && 'cursor-not-allowed opacity-50 bg-surface-faded border-border',
          )}
        >
          {isChecked && <Check className="h-3.5 w-3.5 text-white stroke-[3] animate-pop-in" />}
        </span>
      </span>
    );
  },
);

Checkbox.displayName = 'Checkbox';

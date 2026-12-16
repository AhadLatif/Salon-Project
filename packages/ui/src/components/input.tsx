import * as React from 'react';
import { cn } from '../lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

// Design language contract: inputs use `rounded-input` (12px balanced squircle);
// colors from tokens only. Focus is the global double-ring; the border darkens for feedback.
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        data-ahat-input=""
        type={type}
        className={cn(
          'flex h-10 w-full rounded-input border border-border bg-surface px-3.5 py-2 text-sm text-primary placeholder:text-muted-foreground transition-colors duration-150 focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger aria-invalid:text-danger aria-invalid:focus-visible:border-danger',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export { Input };

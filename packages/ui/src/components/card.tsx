import * as React from 'react';
import { cn } from '../lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {}

// Design language contract: cards use `rounded-card` (16px) + the `shadow-md` token.
const Card = React.forwardRef<HTMLDivElement, CardProps>(({ className, ...props }, ref) => (
  <div
    data-ahat-card=""
    ref={ref}
    className={cn(
      'rounded-card border border-gray-200/80 bg-surface text-primary shadow-md',
      className,
    )}
    {...props}
  />
));
Card.displayName = 'Card';

export { Card };

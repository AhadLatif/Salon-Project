'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';

export type ResponsiveSurfaceProps = {
  trigger: ReactElement;
  title: string;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (value: boolean) => void;
  wide?: boolean;
};

// One focus scope survives rotation. CSS changes the surface from a dialog to a bottom sheet.
export function ResponsiveSurface({
  trigger,
  title,
  children,
  wide,
  ...dialogProps
}: ResponsiveSurfaceProps) {
  return (
    <Dialog.Root {...dialogProps}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="ahat-overlay" />
        <Dialog.Content className="ahat ahat-surface" data-wide={wide} aria-describedby={undefined}>
          <Dialog.Title className="ahat-hidden">{title}</Dialog.Title>
          <Dialog.Close className="ahat-close" aria-label="Close">
            <X size={18} />
          </Dialog.Close>
          <div className="ahat-body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

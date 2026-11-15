'use client';

import { PartnerAccountMenu } from './partner-account-menu';
import { PartnerWorkspaceSwitchers } from './partner-workspace-switchers';

export function PartnerTopBar() {
  return (
    <header className="h-12 w-full border-b border-border bg-surface px-4 flex items-center justify-between shrink-0 select-none z-30">
      <PartnerWorkspaceSwitchers density="topbar" />
      <PartnerAccountMenu triggerSize="compact" />
    </header>
  );
}

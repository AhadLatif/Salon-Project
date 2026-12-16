'use client';

import { PartnerAccountMenu } from './partner-account-menu';
import { PartnerWorkspaceSwitchers } from './partner-workspace-switchers';
import s from './workspace-chrome.module.css';

export function PartnerTopBar({ section }: { section?: string }) {
  return (
    <header data-partner-top-bar className={s.topBar}>
      <div className={s.context}>
        <PartnerWorkspaceSwitchers density="topbar" />
      </div>
      {section && <span className={s.sectionName}>{section}</span>}
      <PartnerAccountMenu triggerSize="touch" />
    </header>
  );
}

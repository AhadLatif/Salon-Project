import type { ReactNode } from 'react';
import s from './workspace-page-header.module.css';

export function WorkspacePageHeader({
  context,
  title,
  description,
  actions,
  navigation,
}: {
  context?: string;
  title: string;
  description: string;
  actions?: ReactNode;
  navigation?: ReactNode;
}) {
  return (
    <header className={s.header}>
      {navigation && <div className={s.navigation}>{navigation}</div>}
      <div className={s.heading}>
        <div className={s.intro}>
          {context && <p className={s.context}>{context}</p>}
          <h1>{title}</h1>
          <p className={s.description}>{description}</p>
        </div>
        {actions && <div className={s.actions}>{actions}</div>}
      </div>
    </header>
  );
}

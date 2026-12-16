import type { ReactNode } from 'react';
import s from './public-status.module.css';
import { Wordmark } from './wordmark';

export function PublicStatus({
  icon,
  title,
  message,
  children,
}: {
  icon: ReactNode;
  title: string;
  message: string;
  children: ReactNode;
}) {
  return (
    <div className={s.shell}>
      <header className={s.header}>
        <Wordmark />
      </header>
      <main className={s.center}>
        <section className={s.card} aria-labelledby="page-status-heading">
          <span className={s.icon} aria-hidden="true">
            {icon}
          </span>
          <h1 id="page-status-heading">{title}</h1>
          <p>{message}</p>
          <div className={s.actions}>{children}</div>
        </section>
      </main>
    </div>
  );
}

import { ArrowRight, type LucideIcon } from 'lucide-react';
import s from './auth-surface.module.css';

export function AuthRoleCard({
  title,
  description,
  action,
  icon: Icon,
  signedIn,
  onSelect,
}: {
  title: string;
  description: string;
  action: string;
  icon: LucideIcon;
  signedIn: boolean;
  onSelect: () => void;
}) {
  return (
    <button type="button" className={s.roleCard} onClick={onSelect}>
      <span className={s.roleIcon}>
        <Icon size={23} aria-hidden="true" />
      </span>
      <span className={s.roleTitle}>
        {title}
        {signedIn && <span className={s.authBadge}>Signed in</span>}
      </span>
      <span className={s.roleDescription}>{description}</span>
      <span className={s.roleAction}>
        {action} <ArrowRight size={17} aria-hidden="true" />
      </span>
    </button>
  );
}

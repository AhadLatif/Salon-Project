import { Heart } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { AccountMenu } from './account-menu';
import type { Filters, Section } from './catalogue';
import s from './home.module.css';
import { DiscoverySearch } from './search';
import { Wordmark } from './wordmark';

type Props = {
  filters: Filters;
  hasSaved: boolean;
  onlySaved: boolean;
  onChoose: (section: Section) => void;
  onApply: (filters: Filters) => void;
  onToggleSaved: () => void;
};

export function DiscoveryHeader({
  filters,
  hasSaved,
  onlySaved,
  onChoose,
  onApply,
  onToggleSaved,
}: Props) {
  return (
    <header className={s.header}>
      <div className={s.bar}>
        <Wordmark onClick={() => onChoose('Studios')} />

        <div className={s.account}>
          <Link href="/for-business">For Business</Link>

          <button
            className={s.circle}
            type="button"
            aria-pressed={onlySaved}
            aria-label="Saved studios"
            onClick={onToggleSaved}
          >
            <Heart size={19} fill={hasSaved ? 'currentColor' : 'none'} />
            <span>Saved</span>
          </button>
          <AccountMenu />
        </div>
      </div>
      <div className={s.hero}>
        <Image src="/salon-beauty.webp" alt="" fill sizes="100vw" priority />
        <h1>
          Beauty &amp; wellness
          <br />
          <em>in New York</em>
        </h1>
        <DiscoverySearch key={String(onlySaved)} value={filters} onApply={onApply} />
      </div>
    </header>
  );
}

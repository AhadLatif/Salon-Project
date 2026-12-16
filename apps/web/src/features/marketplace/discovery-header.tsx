import Image from 'next/image';
import Link from 'next/link';
import { AccountMenu } from './account-menu';
import type { Filters, Section } from './catalogue';
import s from './home.module.css';
import { supportedMarket } from './marketplace-settings';
import { SavedStudiosLink } from './saved-studios-link';
import { DiscoverySearch } from './search';
import { Wordmark } from './wordmark';

type Props = {
  filters: Filters;
  savedCount: number;
  onChoose: (section: Section) => void;
  onApply: (filters: Filters) => void;
};

export function DiscoveryHeader({ filters, savedCount, onChoose, onApply }: Props) {
  return (
    <header className={s.header}>
      <div className={s.bar}>
        <Wordmark onClick={() => onChoose('Studios')} />

        <div className={s.account}>
          <Link href="/for-business">For Business</Link>

          <SavedStudiosLink count={savedCount} />
          <AccountMenu />
        </div>
      </div>
      <div className={s.hero}>
        <Image
          src="/discovery/lahore/hero.webp"
          alt=""
          fill
          sizes="(max-width: 743px) calc(100vw - 24px), (max-width: 1644px) 90vw, 1480px"
          preload
        />
        <h1>
          Beauty &amp; wellness
          <br />
          <em>in {supportedMarket.city}</em>
        </h1>
        <DiscoverySearch value={filters} onApply={onApply} />
      </div>
    </header>
  );
}

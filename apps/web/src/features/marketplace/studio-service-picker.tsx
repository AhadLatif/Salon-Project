'use client';

import { Button, Card } from '@salon/ui';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { Studio } from './catalogue';
import s from './detail.module.css';
import { replaceMarketplaceUrl } from './marketplace-history';
import { formatPkr } from './marketplace-locale';

type Props = {
  studio: Pick<Studio, 'slug' | 'menu'>;
  initialService?: string | null;
  fromSaved?: boolean;
};

export function StudioServicePicker({ studio, initialService = null, fromSaved = false }: Props) {
  const query = useSearchParams();
  const service = query ? query.get('service') : initialService;
  const selected = studio.menu.some((item) => item.name === service) ? service : null;

  const selectedService = studio.menu.find((item) => item.name === selected);

  function chooseService(service: string | null) {
    // Update this history entry so Back from booking restores the selected service.
    const url = new URL(window.location.href);
    if (service) url.searchParams.set('service', service);
    else url.searchParams.delete('service');
    replaceMarketplaceUrl(url);
  }

  return (
    <div className={s.columns}>
      <section aria-labelledby="studio-services-heading">
        <h2 id="studio-services-heading">Services</h2>
        <fieldset className={s.serviceChoices}>
          <legend>Choose one service to preview your selection.</legend>
          {studio.menu.map(({ name: service, specialist, price }) => (
            <label className={s.serviceChoice} key={service}>
              <input
                type="radio"
                name="studio-service"
                value={service}
                checked={selected === service}
                onChange={() => chooseService(service)}
              />
              <span className={s.serviceInfo}>
                <strong>{service}</strong>
                <small>{specialist} · Sample specialist</small>
              </span>
              <b className={s.menuPrice}>{formatPkr(price)}</b>
            </label>
          ))}
        </fieldset>
      </section>
      <aside aria-labelledby="studio-summary-heading">
        <Card className={s.summary}>
          <h2 id="studio-summary-heading">Your visit</h2>
          <p className={s.selection} role="status">
            {selected ? `Selected service: ${selected}` : 'No service selected yet.'}
          </p>
          {selected && (
            <div className={s.visitActions}>
              <Button asChild>
                <Link
                  href={`/studios/${studio.slug}/booking?service=${encodeURIComponent(selected)}${fromSaved ? '&from=saved' : ''}`}
                >
                  Choose date and time
                </Link>
              </Button>
              <button className={s.clearSelection} type="button" onClick={() => chooseService(null)}>
                Clear selection
              </button>
            </div>
          )}
          {selectedService && <p>Sample price: {formatPkr(selectedService.price)}</p>}
          <p>This is a sample studio. Online booking isn’t available yet.</p>
        </Card>
      </aside>
    </div>
  );
}

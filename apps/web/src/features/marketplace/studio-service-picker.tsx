'use client';

import { Button, Card } from '@salon/ui';
import Link from 'next/link';
import { useState } from 'react';
import type { Studio } from './catalogue';
import s from './detail.module.css';

type Props = {
  studio: Pick<Studio, 'slug' | 'services' | 'startingPrice'>;
  initialService?: string | null;
  fromSaved?: boolean;
};

export function StudioServicePicker({ studio, initialService = null, fromSaved = false }: Props) {
  const [selected, setSelected] = useState<string | null>(initialService);

  return (
    <div className={s.columns}>
      <section aria-labelledby="studio-services-heading">
        <h2 id="studio-services-heading">Services</h2>
        <fieldset className={s.serviceChoices}>
          <legend>Choose one service to preview your selection.</legend>
          {studio.services.map((service) => (
            <label className={s.serviceChoice} key={service}>
              <input
                type="radio"
                name="studio-service"
                value={service}
                checked={selected === service}
                onChange={() => setSelected(service)}
              />
              <span>{service}</span>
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
              <button className={s.clearSelection} type="button" onClick={() => setSelected(null)}>
                Clear selection
              </button>
            </div>
          )}
          <p>Studio prices start at ${studio.startingPrice}.</p>
          <p>This is a sample studio. Online booking isn’t available yet.</p>
        </Card>
      </aside>
    </div>
  );
}

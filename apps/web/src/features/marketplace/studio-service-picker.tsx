'use client';

import { Card } from '@salon/ui';
import { useState } from 'react';
import type { Studio } from './catalogue';
import s from './detail.module.css';

type Props = {
  studio: Pick<Studio, 'services' | 'startingPrice'>;
};

export function StudioServicePicker({ studio }: Props) {
  const [selected, setSelected] = useState<string | null>(null);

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
            <button className={s.clearSelection} type="button" onClick={() => setSelected(null)}>
              Clear selection
            </button>
          )}
          <p>Studio prices start at ${studio.startingPrice}.</p>
          <p>This is a sample studio. Online booking isn’t available yet.</p>
        </Card>
      </aside>
    </div>
  );
}

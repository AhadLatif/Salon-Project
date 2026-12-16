import { ArrowUpRight } from 'lucide-react';
import Image from 'next/image';
import { useId } from 'react';
import s from './marketplace-content.module.css';

const treatments = [
  { label: 'Hair & styling', filter: 'Hair', image: '/discovery/lahore/treatment-hair.webp' },
  { label: 'Nails', filter: 'Nail', image: '/discovery/lahore/treatment-nails.webp' },
  {
    label: 'Massage & wellness',
    filter: 'Massage',
    image: '/discovery/lahore/treatment-wellness.webp',
  },
  { label: 'Brows & lashes', filter: 'Brow', image: '/discovery/lahore/treatment-brows.webp' },
] as const;

function TreatmentCard({
  treatment,
  onChoose,
}: {
  treatment: (typeof treatments)[number];
  onChoose: (filter: string) => void;
}) {
  return (
    <button type="button" className={s.treatmentCard} onClick={() => onChoose(treatment.filter)}>
      <Image
        src={treatment.image}
        alt=""
        width={360}
        height={202}
        sizes="(max-width: 700px) 44vw, 22vw"
      />
      <span>
        {treatment.label}
        <ArrowUpRight size={17} aria-hidden="true" />
      </span>
    </button>
  );
}

export function TreatmentDiscovery({ onChoose }: { onChoose: (filter: string) => void }) {
  const headingId = useId();
  return (
    <section className={s.section} id="treatments" aria-labelledby={headingId}>
      <div className={s.sectionHeading}>
        <div>
          <h2 id={headingId}>Explore by treatment</h2>
          <p>Start with a treatment to find studios that offer it.</p>
        </div>
      </div>
      <ul className={s.treatmentGrid}>
        {treatments.map((treatment) => (
          <li key={treatment.filter}>
            <TreatmentCard treatment={treatment} onChoose={onChoose} />
          </li>
        ))}
      </ul>
    </section>
  );
}

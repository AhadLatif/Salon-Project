'use client';

import { Button } from '@salon/ui';
import { useRef } from 'react';
import { ActiveFilters } from './active-filters';
import {
  emptyFilters,
  type Filters,
  filterStudios,
  previewStudios,
  type Section,
} from './catalogue';
import { DiscoveryHeader } from './discovery-header';
import { useDiscovery } from './discovery-state';
import s from './home.module.css';
import { sections } from './marketplace-settings';
import { previewTestimonials } from './preview-testimonials';
import { StudioGrid } from './studio-grid';
import { Testimonials } from './testimonials';
import { TreatmentDiscovery } from './treatment-discovery';

export function DiscoveryHome() {
  const { section, setSection, filters, setFilters, saved, toggle } = useDiscovery();
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const studios = filterStudios(previewStudios, section, filters);
  const filtered = Object.values(filters).some(Boolean);
  const title = filtered ? 'Search results' : 'Explore studios';
  function apply(next: Filters) {
    setSection('Studios');
    setFilters(next);
    document.getElementById('studios')?.scrollIntoView();
  }
  function choose(name: Section) {
    setSection(name);
    setFilters(emptyFilters);
  }
  function removeFilter(field: keyof Filters) {
    setFilters({ ...filters, [field]: '' });
    resultsHeading.current?.focus({ preventScroll: true });
  }
  function clearFilters() {
    choose('Studios');
    resultsHeading.current?.focus({ preventScroll: true });
  }
  const shared = { saved, onSave: toggle };
  return (
    <div className={s.home}>
      <DiscoveryHeader
        key={section}
        filters={filters}
        savedCount={saved.length}
        onChoose={choose}
        onApply={apply}
      />
      <main id="studios" className={s.content}>
        <div className={s.heading}>
          <h2 ref={resultsHeading} tabIndex={-1}>
            {title}
          </h2>
          {!filtered && (
            <nav className={s.tabs} aria-label="Studio categories">
              {sections.map(({ name }) => (
                <Button
                  variant="outline"
                  key={name}
                  type="button"
                  aria-pressed={section === name}
                  onClick={() => choose(name)}
                >
                  {name === 'Studios' ? 'All studios' : name}
                </Button>
              ))}
            </nav>
          )}
        </div>
        <div className={s.note} data-preview={!filtered} aria-live="polite">
          {filtered
            ? `${studios.length} matching sample ${studios.length === 1 ? 'studio' : 'studios'}`
            : 'Sample Lahore studios · Example PKR prices · No live booking'}
        </div>
        {filtered && (
          <ActiveFilters value={filters} onRemove={removeFilter} onClear={clearFilters} />
        )}
        {studios.length ? (
          <StudioGrid studios={studios} {...shared} />
        ) : (
          <p className={s.empty}>No studios found. Try another service or location.</p>
        )}
        <TreatmentDiscovery onChoose={(service) => apply({ ...emptyFilters, service })} />
        <Testimonials
          id="testimonials"
          title="Testimonials"
          description="Design preview. All reviewers, ratings, and quotes are fictional."
          reviews={previewTestimonials}
        />
      </main>
    </div>
  );
}

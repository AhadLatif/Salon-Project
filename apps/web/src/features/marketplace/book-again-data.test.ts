import { describe, expect, it } from 'vitest';
import { getSampleRepeatHref, getSampleRepeatVisit, sampleVisits } from './book-again-data';
import { getStudio } from './catalogue';

describe('sample repeat visits', () => {
  it('links only to service names present in the matching studio', () => {
    for (const visit of sampleVisits) {
      expect(getStudio(visit.studioSlug)?.services).toContain(visit.service);
      expect(getSampleRepeatHref(visit)).toContain(encodeURIComponent(visit.service));
      expect(getSampleRepeatVisit(visit.id, visit.studioSlug, visit.service)).toEqual(visit);
    }
  });

  it('does not apply repeat context for mismatched or ambiguous inputs', () => {
    expect(getSampleRepeatVisit('sample-blowout', 'blush-nail-atelier', 'Gel Manicure')).toBeNull();
    expect(getSampleRepeatVisit('sample-blowout', 'luxe-hair-beauty', 'Full Balayage')).toBeNull();
    expect(
      getSampleRepeatVisit(['sample-blowout'], 'luxe-hair-beauty', 'Haircut & Blow-Dry'),
    ).toBeNull();
  });
});

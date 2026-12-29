import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { branchDate, formatBranchTime } from '../booking-time';
import { BookingCheckoutForm } from '../components/booking-checkout-form';
import { MarketplaceCategoryRail } from '../components/marketplace-category-rail';
import { MarketplaceHeroSearch } from '../components/marketplace-hero-search';
import { VenueCard } from '../components/venue-card';
import type { PublicBusinessDetail } from '../types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('../api', () => ({
  useMarketplaceCities: () => ({
    data: [
      { id: 'islamabad', name: 'Islamabad', countryCode: 'PK' },
      { id: 'lahore', name: 'Lahore', countryCode: 'PK' },
    ],
  }),
}));

describe('Marketplace Components UI & Contract Tests', () => {
  const mockBusiness: PublicBusinessDetail = {
    id: 'biz-123',
    name: 'Luxe Hair Studio',
    slug: 'luxe-hair-studio',
    description: 'Premier hair and beauty salon downtown.',
    socialLinks: null,
    branches: [
      {
        id: 'branch-1',
        name: 'Downtown Branch',
        addressLine1: '123 Main Street',
        addressLine2: null,
        city: 'New York',
        state: 'NY',
        postalCode: '10001',
        countryCode: 'US',
        latitude: null,
        longitude: null,
        timezone: 'America/New_York',
        currency: 'USD',
      },
    ],
    services: [
      {
        id: 'srv-1',
        name: "Women's Haircut",
        description: 'Complete wash, cut, and blow-dry style',
        durationMinutes: 45,
        defaultPrice: '65.00',
        categoryId: 'cat-1',
        categoryName: 'Hair',
      },
      {
        id: 'srv-2',
        name: 'Balayage Color',
        description: 'Hand-painted highlights with toner and treatment',
        durationMinutes: 120,
        defaultPrice: '180.00',
        categoryId: 'cat-1',
        categoryName: 'Hair',
      },
    ],
    staff: [
      {
        id: 'staff-1',
        displayName: 'Sarah Miller',
        jobTitle: 'Senior Stylist',
        biography: null,
      },
    ],
  };

  it('keeps the booking summary and blocks reservation when the restored time check fails', () => {
    const noop = () => {};
    const markup = renderToStaticMarkup(
      <BookingCheckoutForm
        salon={mockBusiness}
        selectedServices={mockBusiness.services ?? []}
        selectedStaff={null}
        selectedSlot={{
          staffMemberId: 'staff-1',
          startsAt: '2030-01-02T10:00:00Z',
          endsAt: '2030-01-02T11:00:00Z',
        }}
        timezone="Asia/Karachi"
        firstName="Guest"
        onChangeFirstName={noop}
        lastName=""
        onChangeLastName={noop}
        phoneNumber=""
        onChangePhoneNumber={noop}
        notes=""
        onChangeNotes={noop}
        onSubmit={noop}
        isPending={false}
        slotCheck="failed"
        onRetrySlotCheck={noop}
      />,
    );

    expect(markup).toContain('Jan 2, 3:00 PM');
    expect(markup).toContain('Balayage Color');
    expect(markup).toContain('Retry time check');
    expect(markup).toMatch(/<button[^>]* disabled=""[^>]*>Confirm &amp; Reserve Appointment/);
  });

  it('shows a real salon and branch without implying a rating or a time slot', () => {
    const html = renderToStaticMarkup(<VenueCard business={mockBusiness} />);

    expect(html).toContain('Luxe Hair Studio');
    expect(html).toContain('/a/luxe-hair-studio?branchId=');
    expect(html).toContain('123 Main Street, New York');
    expect(html).not.toMatch(/Top Rated|Verified Venue|6:00 PM|\(120\)/);
  });

  it('links treatment categories to the full marketplace search', () => {
    const html = renderToStaticMarkup(<MarketplaceCategoryRail />);
    expect(html).toContain('aria-label="Browse treatments by category"');
    expect(html).toContain('href="/search"');
    expect(html).toContain('href="/search?q=Nails"');
    expect(html).toContain('href="/search?q=Spa+%26+Wellness"');
  });

  it('uses the branch civil date and clock even when the appointment crosses midnight in UTC', () => {
    const instant = '2030-01-02T20:30:00Z';
    expect(branchDate(new Date(instant), 'Asia/Karachi')).toBe('2030-01-03');
    expect(formatBranchTime(instant, 'Asia/Karachi')).toBe('1:30 AM');
    expect(formatBranchTime(instant, 'Asia/Dubai')).toBe('12:30 AM');
  });

  it('opens the location search while keeping the treatment', () => {
    const html = renderToStaticMarkup(<MarketplaceHeroSearch initialTreatment="Haircut" />);

    expect(html).toContain('Book local selfcare services');
    expect(html).toContain('Haircut');
    expect(html).toContain('/search?q=Haircut&amp;where=1');
    expect(html).not.toContain('<option');
    expect(html).toContain('Search Salons');
  });
});

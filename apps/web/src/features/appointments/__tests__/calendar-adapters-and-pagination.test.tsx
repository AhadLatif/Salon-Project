import { TimePicker } from '@salon/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { partnerApi } from '@/lib/api-client';
import {
  fetchAppointments,
  fetchCalendarServices,
  fetchCalendarStaff,
  mapServiceDtoToCalendarService,
  mapStaffDtoToCalendarStaff,
} from '../api';
import { EditServicePanel } from '../components/booking-slide-over/edit-service-panel';
import {
  deriveBaseStartTimeFromEditedSegment,
  recomputeSequentialDraftSegments,
} from '../components/booking-slide-over/segment-timing';
import { resolveServiceCategoryLabel } from '../components/booking-slide-over/select-service-column';
import type { DraftSegment } from '../components/booking-slide-over/types';
import type { Appointment } from '../types';
import { humanizeBookingError } from '../utils/humanize-booking-error';

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return {
    ...actual,
    partnerApi: {
      GET: vi.fn(),
      POST: vi.fn(),
      PATCH: vi.fn(),
    },
  };
});

function buildMockAppointment(id: string): Appointment {
  return {
    id,
    businessId: 'biz-1',
    branchId: 'branch-1',
    businessCustomerId: 'cust-1',
    customerName: `Client ${id}`,
    status: 'confirmed',
    bookingChannel: 'business_dashboard',
    scheduledStartAt: '2026-10-18T14:00:00.000Z',
    scheduledEndAt: '2026-10-18T14:45:00.000Z',
    segments: [],
    createdAt: '2026-10-18T10:00:00.000Z',
    updatedAt: '2026-10-18T10:00:00.000Z',
  };
}

describe('Calendar DTO Adapters, Bounded Pagination & Sequential Booking Semantics (FE-05, FE-14, FE-15, FE-20)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('maps backend ServiceResponse (defaultPrice, defaultDurationMinutes) onto CalendarService and filters inactive services (FE-05)', async () => {
    const mapped = mapServiceDtoToCalendarService({
      id: 'svc-1',
      name: 'Balayage & Toner',
      defaultPrice: '185.00',
      defaultDurationMinutes: 90,
      bufferBeforeMinutes: 5,
      bufferAfterMinutes: 10,
      categoryId: 'cat-color',
      categoryName: 'Hair Color',
      color: 'rose',
      isBookable: true,
      isActive: true,
    });

    expect(mapped).toEqual({
      id: 'svc-1',
      name: 'Balayage & Toner',
      price: '185.00',
      durationMinutes: 90,
      bufferBeforeMinutes: 5,
      bufferAfterMinutes: 10,
      categoryId: 'cat-color',
      categoryName: 'Hair Color',
      color: 'rose',
      isBookable: true,
      isActive: true,
    });

    vi.mocked(partnerApi.GET).mockResolvedValueOnce({
      response: new Response(null, { status: 200 }),
      data: {
        success: true,
        data: {
          services: [
            {
              id: 'svc-active',
              name: 'Precision Haircut',
              defaultPrice: '65.00',
              defaultDurationMinutes: 45,
              isActive: true,
            },
            {
              id: 'svc-inactive',
              name: 'Archived Service',
              defaultPrice: '40.00',
              defaultDurationMinutes: 30,
              isActive: false,
            },
          ],
        },
        error: null,
      },
    } as never);

    const services = await fetchCalendarServices('biz-1');
    expect(services).toHaveLength(1);
    expect(services[0]?.id).toBe('svc-active');
    expect(services[0]?.price).toBe('65.00');
    expect(services[0]?.durationMinutes).toBe(45);
  });

  it('maps backend StaffMemberResponse onto CalendarStaffMember and filters inactive staff (FE-05)', async () => {
    const staffDto = mapStaffDtoToCalendarStaff({
      id: 'staff-1',
      displayName: 'Elena Rostova',
      email: 'elena@salon.com',
      jobTitle: 'Master Stylist',
      status: 'active',
    });
    expect(staffDto.displayName).toBe('Elena Rostova');
    expect(staffDto.status).toBe('active');

    vi.mocked(partnerApi.GET).mockResolvedValueOnce({
      response: new Response(null, { status: 200 }),
      data: {
        success: true,
        data: {
          staff: [
            { id: 'staff-active', displayName: 'Elena', status: 'active' },
            { id: 'staff-inactive', displayName: 'Former Stylist', status: 'inactive' },
          ],
        },
        error: null,
      },
    } as never);

    const staffList = await fetchCalendarStaff('biz-1');
    expect(staffList).toHaveLength(1);
    expect(staffList[0]?.id).toBe('staff-active');
  });

  it('traverses pages in fetchAppointments when meta.total > 100 and respects AbortSignal (FE-15)', async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => buildMockAppointment(`apt-${i + 1}`));
    const page2 = Array.from({ length: 25 }, (_, i) => buildMockAppointment(`apt-${i + 101}`));

    vi.mocked(partnerApi.GET)
      .mockResolvedValueOnce({
        response: new Response(null, { status: 200 }),
        data: {
          success: true,
          data: { appointments: page1 },
          meta: { total: 125, limit: 100, offset: 0 },
          error: null,
        },
      } as never)
      .mockResolvedValueOnce({
        response: new Response(null, { status: 200 }),
        data: {
          success: true,
          data: { appointments: page2 },
          meta: { total: 125, limit: 100, offset: 100 },
          error: null,
        },
      } as never);

    const result = await fetchAppointments('biz-1', {
      branchId: 'branch-1',
      startDate: '2026-10-18T00:00:00.000Z',
      endDate: '2026-10-25T23:59:59.999Z',
    });

    expect(partnerApi.GET).toHaveBeenCalledTimes(2);
    expect(result.appointments).toHaveLength(125);
    expect(result.total).toBe(125);
    expect(result.isTruncated).toBe(false);

    // Verify AbortSignal stops mid-traversal immediately
    const abortController = new AbortController();
    vi.mocked(partnerApi.GET).mockImplementationOnce((async () => {
      abortController.abort();
      return {
        response: new Response(null, { status: 200 }),
        data: {
          success: true,
          data: { appointments: page1 },
          meta: { total: 250, limit: 100, offset: 0 },
          error: null,
        },
      };
    }) as never);

    await expect(
      fetchAppointments(
        'biz-1',
        {
          branchId: 'branch-1',
          startDate: '2026-10-18T00:00:00.000Z',
          endDate: '2026-10-25T23:59:59.999Z',
        },
        abortController.signal,
      ),
    ).rejects.toThrow(/aborted/i);
  });

  it('computes strictly sequential multi-segment start times and renders read-only catalog pricing in EditServicePanel (FE-14)', () => {
    const baseStart = new Date('2026-10-18T14:00:00.000Z');
    const rawDrafts: DraftSegment[] = [
      {
        id: 'seg-1',
        serviceId: 'svc-1',
        serviceName: 'Haircut',
        staffMemberId: 'staff-1',
        staffName: 'Elena',
        price: '65.00',
        durationMinutes: 30,
        startTime: baseStart,
      },
      {
        id: 'seg-2',
        serviceId: 'svc-2',
        serviceName: 'Gloss Treatment',
        staffMemberId: 'staff-1',
        staffName: 'Elena',
        price: '55.00',
        durationMinutes: 45,
        startTime: baseStart, // previously stayed equal to baseStart!
      },
      {
        id: 'seg-3',
        serviceId: 'svc-3',
        serviceName: 'Blowout',
        staffMemberId: 'staff-2',
        staffName: 'Marco',
        price: '45.00',
        durationMinutes: 30,
        startTime: baseStart,
      },
    ];

    const sequential = recomputeSequentialDraftSegments(baseStart, rawDrafts, []);
    expect(sequential[0]?.startTime.toISOString()).toBe('2026-10-18T14:00:00.000Z');
    expect(sequential[1]?.startTime.toISOString()).toBe('2026-10-18T14:30:00.000Z');
    expect(sequential[2]?.startTime.toISOString()).toBe('2026-10-18T15:15:00.000Z');

    // Moving segment #2 (index 1) to 15:00Z shifts baseStart to 14:30Z so segment #1 is 14:30..15:00, segment #2 is 15:00..15:45, segment #3 is 15:45..16:15
    const newBase = deriveBaseStartTimeFromEditedSegment(
      sequential,
      1,
      new Date('2026-10-18T15:00:00.000Z'),
    );
    expect(newBase.toISOString()).toBe('2026-10-18T14:30:00.000Z');

    // Verify EditServicePanel renders Catalog Price as disabled/readOnly
    const targetSegment = sequential[1];
    expect(targetSegment).toBeDefined();
    if (!targetSegment) throw new Error('Missing second segment');

    const panelHtml = renderToStaticMarkup(
      <EditServicePanel
        segment={targetSegment}
        segmentIndex={1}
        branchTimezone="UTC"
        services={[
          { id: 'svc-1', name: 'Haircut', price: '65.00', durationMinutes: 30 },
          { id: 'svc-2', name: 'Gloss Treatment', price: '55.00', durationMinutes: 45 },
        ]}
        staffMembers={[{ id: 'staff-1', displayName: 'Elena' }]}
        onSaveSegment={vi.fn()}
        onBack={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(panelHtml).toContain('Catalog Price');
    expect(panelHtml).toContain('Segment price is resolved from the service catalog');
    expect(panelHtml).toContain('Sequential service #2');
    expect(panelHtml).toContain('id="time-select"');
    expect(panelHtml).not.toMatch(
      /next available slots|open calendar gaps|shifts verified on save/i,
    );
    const priceInputMatch = panelHtml.match(/<input[^>]*id="price-input"[^>]*>/);
    expect(priceInputMatch?.[0]).toContain('disabled=""');
    expect(priceInputMatch?.[0]?.toLowerCase()).toContain('readonly=""');
    expect(priceInputMatch?.[0]).toContain('value="55.00"');
  });

  it('preserves non-standard 24h time values in TimePicker display (FE-20)', () => {
    const html = renderToStaticMarkup(<TimePicker value="09:10" onChange={vi.fn()} />);
    expect(html).toContain('9:10 AM');
  });

  it('resolves service category names cleanly and never leaks raw UUID strings as category headings', () => {
    const rawCatUuid = '01a1ac5c-24a7-7047-8a3b-3db331ce3d45';
    const categoryMap = new Map<string, string>([[rawCatUuid, 'Hair & Styling']]);

    // 1. Uses categoryName from DTO when present
    expect(
      resolveServiceCategoryLabel(
        {
          id: 'svc-1',
          name: 'Haircut',
          durationMinutes: 45,
          price: '50.00',
          categoryId: rawCatUuid,
          categoryName: 'Signature Cuts',
        },
        categoryMap,
      ),
    ).toBe('Signature Cuts');

    // 2. Falls back to categoryMap when categoryName is absent
    expect(
      resolveServiceCategoryLabel(
        {
          id: 'svc-1',
          name: 'Haircut',
          durationMinutes: 45,
          price: '50.00',
          categoryId: rawCatUuid,
          categoryName: null,
        },
        categoryMap,
      ),
    ).toBe('Hair & Styling');

    // 3. Falls back to "General" when categoryMap is empty — never emits the raw UUID
    expect(
      resolveServiceCategoryLabel(
        {
          id: 'svc-1',
          name: 'Haircut',
          durationMinutes: 45,
          price: '50.00',
          categoryId: rawCatUuid,
          categoryName: null,
        },
        new Map(),
      ),
    ).toBe('General');
  });

  it('humanizes backend booking ConflictError messages by replacing UUIDs with entity display names', () => {
    const serviceUuid = '01a1ac5c-24ed-767a-9938-7e4bfe55d1e1';
    const branchUuid = '01a1ac5c-23cf-74ff-bf97-71e01a3833a0';
    const staffUuid = '01a1ac5c-9999-7000-8000-111122223333';

    const humanized = humanizeBookingError(
      `Service ${serviceUuid} is not bookable at branch ${branchUuid}.`,
      {
        services: [{ id: serviceUuid, name: 'Haircut & Styling' }],
        branches: [{ id: branchUuid, name: 'Luxe Hair Studio' }],
      },
    );

    expect(humanized).toBe('"Haircut & Styling" is not bookable at Luxe Hair Studio.');
    expect(humanized).not.toContain(serviceUuid);
    expect(humanized).not.toContain(branchUuid);

    const staffError = humanizeBookingError(
      `Staff member ${staffUuid} has approved time off during the requested slot.`,
      {
        staffMembers: [{ id: staffUuid, displayName: 'Momin' }],
      },
    );
    expect(staffError).toBe('Momin has approved time off during the requested slot.');
  });
});

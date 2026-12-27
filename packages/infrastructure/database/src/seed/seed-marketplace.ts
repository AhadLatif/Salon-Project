import { eq, sql } from 'drizzle-orm';
import {
  branches,
  businesses,
  businessMembers,
  businessRoles,
  closePool,
  db,
  openingHours,
  serviceCategories,
  services,
  staffBranchAssignments,
  staffMembers,
  staffScheduleShifts,
  staffServices,
  staffWorkSchedules,
} from '../index.js';

interface SeedSalonConfig {
  slug: string;
  name: string;
  description: string;
  email: string;
  phoneNumber: string;
  branch: {
    name: string;
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
    countryCode: string;
    timezone: string;
    currency: string;
    latitude: number;
    longitude: number;
  };
  categories: Array<{
    name: string;
    services: Array<{
      name: string;
      description: string;
      durationMinutes: number;
      defaultPrice: string;
    }>;
  }>;
  staff: Array<{
    displayName: string;
    jobTitle: string;
    biography: string;
  }>;
}

const MARKETPLACE_SALONS: SeedSalonConfig[] = [
  {
    slug: 'luxe-hair-studio',
    name: 'Luxe Hair Studio',
    description:
      'Signature precision cuts, lived-in balayage, and restorative keratin rituals in the heart of Gulberg.',
    email: 'hello@luxehairstudio.example.com',
    phoneNumber: '+923001234567',
    branch: {
      name: 'Gulberg Main Studio',
      addressLine1: '45 Main Boulevard, Gulberg III',
      city: 'Lahore',
      state: 'Punjab',
      postalCode: '54660',
      countryCode: 'PK',
      timezone: 'Asia/Karachi',
      currency: 'USD',
      latitude: 31.5102,
      longitude: 74.3441,
    },
    categories: [
      {
        name: 'Hair',
        services: [
          {
            name: "Women's Signature Haircut & Blow-Dry",
            description:
              'Bespoke consultation, relaxing scalp wash, precision cut, and bouncy finish.',
            durationMinutes: 45,
            defaultPrice: '65.00',
          },
          {
            name: 'Hand-Painted Balayage & Gloss',
            description:
              'Seamless dimensional highlights paired with bond-building gloss treatment.',
            durationMinutes: 120,
            defaultPrice: '185.00',
          },
          {
            name: 'Keratin Silk Smoothing',
            description: 'Frizz-eliminating keratin infusion for luminous, manageable hair.',
            durationMinutes: 90,
            defaultPrice: '140.00',
          },
        ],
      },
      {
        name: 'Brows & Lashes',
        services: [
          {
            name: 'Brow Lamination & Tint',
            description: 'Sculpted, feathered brows with custom hybrid tint.',
            durationMinutes: 30,
            defaultPrice: '45.00',
          },
        ],
      },
    ],
    staff: [
      {
        displayName: 'Ayesha Khan',
        jobTitle: 'Creative Director',
        biography: '10+ years specializing in dimensional color and editorial styling.',
      },
      {
        displayName: 'Zainab Tariq',
        jobTitle: 'Senior Stylist',
        biography: 'Precision cutting specialist focused on effortless everyday texture.',
      },
    ],
  },
  {
    slug: 'cloud-valley-wellness',
    name: 'Cloud Valley Wellness',
    description:
      'Sanctuary for holistic massage therapy, clinical HydraFacials, and calm restoration.',
    email: 'care@cloudvalley.example.com',
    phoneNumber: '+923009876543',
    branch: {
      name: 'Cloud Valley Flagship',
      addressLine1: '12751 Millennium Apt 407, DHA Phase 5',
      city: 'Lahore',
      state: 'Punjab',
      postalCode: '54792',
      countryCode: 'PK',
      timezone: 'Asia/Karachi',
      currency: 'USD',
      latitude: 31.4697,
      longitude: 74.4071,
    },
    categories: [
      {
        name: 'Spa & Wellness',
        services: [
          {
            name: 'Deep Tissue Restoration Massage',
            description: 'Targeted myofascial release to melt tension and restore mobility.',
            durationMinutes: 60,
            defaultPrice: '85.00',
          },
          {
            name: 'Aromatherapy Swedish Ritual',
            description: 'Warm essential oil full-body relaxation massage.',
            durationMinutes: 60,
            defaultPrice: '75.00',
          },
        ],
      },
      {
        name: 'Facials',
        services: [
          {
            name: 'Signature Glass-Skin HydraFacial',
            description: 'Multi-step vortex cleansing, gentle exfoliation, and peptide hydration.',
            durationMinutes: 45,
            defaultPrice: '110.00',
          },
        ],
      },
    ],
    staff: [
      {
        displayName: 'Dr. Sana Malik',
        jobTitle: 'Lead Aesthetician',
        biography: 'Clinical skincare specialist focused on barrier repair and glow facials.',
      },
      {
        displayName: 'Hira Ahmed',
        jobTitle: 'Senior Massage Therapist',
        biography: 'Certified in deep tissue, lymphatic drainage, and hot stone therapy.',
      },
    ],
  },
  {
    slug: 'gentlemans-cut-barbershop',
    name: "Gentleman's Cut Barbershop",
    description:
      'Modern grooming lounge offering tailored skin fades, hot-towel straight-razor shaves, and beard sculpting.',
    email: 'bookings@gentlemanscut.example.com',
    phoneNumber: '+12125550188',
    branch: {
      name: 'SoHo Flagship',
      addressLine1: '210 Mercer Street',
      city: 'New York',
      state: 'NY',
      postalCode: '10012',
      countryCode: 'US',
      timezone: 'America/New_York',
      currency: 'USD',
      latitude: 40.7265,
      longitude: -73.9963,
    },
    categories: [
      {
        name: 'Barbershop',
        services: [
          {
            name: 'Executive Skin Fade & Style',
            description: 'Precision clipper fade, scissor top work, wash, and matte finish.',
            durationMinutes: 45,
            defaultPrice: '55.00',
          },
          {
            name: 'Hot Towel Shave & Beard Trim',
            description: 'Essential oil steam towels, straight razor line-up, and cooling balm.',
            durationMinutes: 30,
            defaultPrice: '40.00',
          },
        ],
      },
    ],
    staff: [
      {
        displayName: 'Marcus Vance',
        jobTitle: 'Master Barber',
        biography: 'Specializes in classic tapers, razor fades, and tailored beard architecture.',
      },
      {
        displayName: 'Devon Brooks',
        jobTitle: 'Senior Barber',
        biography: 'Precision scissor cuts and traditional hot-towel shaves.',
      },
    ],
  },
  {
    slug: 'velvet-nail-beauty-bar',
    name: 'Velvet Nail & Beauty Bar',
    description:
      'Minimalist nail studio specializing in BIAB builder gel, Russian manicures, and spa pedicures.',
    email: 'hello@velvetnails.example.com',
    phoneNumber: '+442079460911',
    branch: {
      name: 'Chelsea Studio',
      addressLine1: "42 King's Road, Chelsea",
      city: 'London',
      state: 'Greater London',
      postalCode: 'SW3 4UD',
      countryCode: 'GB',
      timezone: 'Europe/London',
      currency: 'GBP',
      latitude: 51.4912,
      longitude: -0.1618,
    },
    categories: [
      {
        name: 'Nails',
        services: [
          {
            name: 'BIAB Builder Gel Manicure',
            description: 'Detailed cuticle work with strengthening builder gel and glossy topcoat.',
            durationMinutes: 60,
            defaultPrice: '60.00',
          },
          {
            name: 'Luxury Botanical Pedicure',
            description: 'Mineral soak, callus smoothing, exfoliation, and gel polish.',
            durationMinutes: 60,
            defaultPrice: '70.00',
          },
        ],
      },
    ],
    staff: [
      {
        displayName: 'Elena Rostova',
        jobTitle: 'Lead Nail Artist',
        biography: 'Precision e-file cuticle specialist and minimalist nail art designer.',
      },
    ],
  },
];

async function seedSalon(config: SeedSalonConfig): Promise<void> {
  const existing = await db.query.businesses.findFirst({
    where: eq(businesses.slug, config.slug),
  });

  if (existing) {
    // Ensure existing seed business & branches remain published for marketplace testing
    await db
      .update(businesses)
      .set({ status: 'active', isPublished: true })
      .where(eq(businesses.id, existing.id));

    await db
      .update(branches)
      .set({ status: 'active', isPublished: true })
      .where(eq(branches.businessId, existing.id));

    console.info(`⏭️  ${config.name} (${config.slug}) already exists — verified published.`);
    return;
  }

  await db.transaction(async (tx) => {
    const [biz] = await tx
      .insert(businesses)
      .values({
        slug: config.slug,
        name: config.name,
        description: config.description,
        email: config.email,
        phoneNumber: config.phoneNumber,
        status: 'active',
        isPublished: true,
        verifiedAt: new Date(),
      })
      .returning();
    if (!biz) throw new Error(`Failed to insert business ${config.slug}`);

    const [branch] = await tx
      .insert(branches)
      .values({
        businessId: biz.id,
        name: config.branch.name,
        phoneNumber: config.phoneNumber,
        email: config.email,
        timezone: config.branch.timezone,
        currency: config.branch.currency,
        addressLine1: config.branch.addressLine1,
        city: config.branch.city,
        state: config.branch.state,
        postalCode: config.branch.postalCode,
        countryCode: config.branch.countryCode,
        latitude: config.branch.latitude.toFixed(6),
        longitude: config.branch.longitude.toFixed(6),
        location: sql`ST_SetSRID(ST_MakePoint(${config.branch.longitude}, ${config.branch.latitude}), 4326)::geography`,
        status: 'active',
        isPublished: true,
      })
      .returning();
    if (!branch) throw new Error(`Failed to insert branch for ${config.slug}`);

    // Opening hours: Monday (1) to Saturday (6) 09:00-20:00, Sunday (7) 10:00-18:00
    await tx.insert(openingHours).values(
      [1, 2, 3, 4, 5, 6, 7].map((dayOfWeek) => ({
        businessId: biz.id,
        branchId: branch.id,
        dayOfWeek,
        isClosed: false,
        opensAt: dayOfWeek === 7 ? '10:00:00' : '09:00:00',
        closesAt: dayOfWeek === 7 ? '18:00:00' : '20:00:00',
      })),
    );

    // Default Specialist Role for schedule-only staff profiles
    const [specialistRole] = await tx
      .insert(businessRoles)
      .values({
        businessId: biz.id,
        name: 'Specialist',
        description: 'Service provider profile',
        isSystem: true,
        displayOrder: 1,
      })
      .returning();
    if (!specialistRole) throw new Error(`Failed to insert role for ${config.slug}`);

    // Seed Categories & Services
    const createdServiceIds: string[] = [];
    for (const [catIdx, catCfg] of config.categories.entries()) {
      const [category] = await tx
        .insert(serviceCategories)
        .values({
          businessId: biz.id,
          name: catCfg.name,
          displayOrder: catIdx,
          isActive: true,
        })
        .returning();
      if (!category) throw new Error(`Failed to insert category ${catCfg.name}`);

      for (const srvCfg of catCfg.services) {
        const [srv] = await tx
          .insert(services)
          .values({
            businessId: biz.id,
            categoryId: category.id,
            name: srvCfg.name,
            description: srvCfg.description,
            defaultPrice: srvCfg.defaultPrice,
            defaultDurationMinutes: srvCfg.durationMinutes,
            isBookable: true,
            isActive: true,
          })
          .returning();
        if (!srv) throw new Error(`Failed to insert service ${srvCfg.name}`);
        createdServiceIds.push(srv.id);
      }
    }

    // Seed Staff, Branch Assignments, Service Capabilities, and Weekly Shifts
    for (const staffCfg of config.staff) {
      const [member] = await tx
        .insert(businessMembers)
        .values({
          businessId: biz.id,
          roleId: specialistRole.id,
          status: 'schedule_only',
        })
        .returning();
      if (!member) throw new Error(`Failed to insert member for ${staffCfg.displayName}`);

      const [staff] = await tx
        .insert(staffMembers)
        .values({
          businessId: biz.id,
          businessMemberId: member.id,
          status: 'active',
          displayName: staffCfg.displayName,
          jobTitle: staffCfg.jobTitle,
          biography: staffCfg.biography,
          employmentType: 'full_time',
        })
        .returning();
      if (!staff) throw new Error(`Failed to insert staff ${staffCfg.displayName}`);

      await tx.insert(staffBranchAssignments).values({
        businessId: biz.id,
        staffMemberId: staff.id,
        branchId: branch.id,
        isPrimary: true,
      });

      if (createdServiceIds.length > 0) {
        await tx.insert(staffServices).values(
          createdServiceIds.map((serviceId) => ({
            businessId: biz.id,
            staffMemberId: staff.id,
            serviceId,
            isBookable: true,
          })),
        );
      }

      const [schedule] = await tx
        .insert(staffWorkSchedules)
        .values({
          businessId: biz.id,
          staffMemberId: staff.id,
          branchId: branch.id,
          recurrencePattern: 'weekly',
          effectiveFrom: '2025-01-01',
        })
        .returning();
      if (!schedule) throw new Error(`Failed to insert schedule for ${staffCfg.displayName}`);

      await tx.insert(staffScheduleShifts).values(
        [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          workScheduleId: schedule.id,
          dayOfWeek,
          startsAt: '09:00:00',
          endsAt: '19:00:00',
        })),
      );
    }

    console.info(
      `✅ Seeded marketplace salon: ${config.name} (/a/${config.slug}) in ${config.branch.city}`,
    );
  });
}

export async function seedMarketplace(): Promise<void> {
  console.info('🌱 Starting marketplace demo data seeding...');
  for (const salon of MARKETPLACE_SALONS) {
    await seedSalon(salon);
  }
  console.info('🎉 Marketplace seeding complete!');
}

if (
  process.argv[1]?.endsWith('seed-marketplace.ts') ||
  process.argv[1]?.endsWith('seed-marketplace.js')
) {
  seedMarketplace()
    .catch((err) => {
      console.error('❌ Failed to seed marketplace data:', err);
      process.exit(1);
    })
    .finally(async () => {
      await closePool();
    });
}

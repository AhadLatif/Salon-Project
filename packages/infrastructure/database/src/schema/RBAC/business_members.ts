import { sql } from 'drizzle-orm';
import {
  foreignKey,
  index,
  pgEnum,
  pgTable,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { businesses } from '../business/businesses.js';
import { users } from '../identity/users.js';
import { generateId, helperTimeStamp } from '../shared/index.js';
import { businessRoles } from './business_roles.js';

export const businessMemberStatusEnum = pgEnum('business_member_status', [
  'active',
  'invited',
  'schedule_only',
]);

export const businessMembers = pgTable(
  'business_members',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => generateId()),

    //  Cross-Module FK via String (No imports needed!)
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'restrict' }),

    // Nullable for schedule_only staff and pending invitations for not-yet-registered users
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),

    // Lowercase email for pending invitations before a platform account is linked/activated
    invitedEmail: varchar('invited_email', { length: 320 }),

    // Intra-Module FK (Safe to import and use directly)
    roleId: uuid('role_id').notNull(),

    status: businessMemberStatusEnum('status').notNull().default('active'),

    joinedAt: timestamp('joined_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    ...helperTimeStamp,
  },
  (table) => [
    index('idx_business_members_business').on(table.businessId),
    index('idx_business_members_user').on(table.userId),
    index('idx_business_members_role').on(table.roleId),
    uniqueIndex('uq_business_user').on(table.businessId, table.userId),
    uniqueIndex('uq_business_member_invited_email')
      .on(table.businessId, sql`lower(${table.invitedEmail})`)
      .where(sql`${table.invitedEmail} IS NOT NULL`),
    unique('uq_bus_members_tenant_id').on(table.businessId, table.id),

    foreignKey({
      name: 'fk_business_member_role_tenant',
      columns: [table.businessId, table.roleId],
      foreignColumns: [businessRoles.businessId, businessRoles.id],
    }).onDelete('restrict'),
  ],
);

import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { branches } from '../business/branches.js';
import { businesses } from '../business/businesses.js';
import { helperTimeStamp } from '../shared/index.js';
import { mediaFiles } from './media_files.js';

export const branchMediaPurposeEnum = pgEnum('branch_media_purpose', [
  'cover_image',
  'gallery_image',
]);

export const branchMedia = pgTable(
  'branch_media',
  {
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').notNull(),
    mediaFileId: uuid('media_file_id').notNull(),
    purpose: branchMediaPurposeEnum('purpose').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isPrimary: boolean('is_primary').notNull().default(false),
    ...helperTimeStamp,
  },
  (table) => [
    primaryKey({ columns: [table.branchId, table.mediaFileId] }),
    index('idx_branch_media_business').on(table.businessId),
    index('idx_branch_media_branch_order').on(table.branchId, table.sortOrder),
    uniqueIndex('uq_branch_media_primary').on(table.branchId).where(sql`${table.isPrimary} = true`),
    check('chk_branch_media_sort_order', sql`${table.sortOrder} >= 0`),
    foreignKey({
      name: 'fk_branch_media_branch_tenant',
      columns: [table.businessId, table.branchId],
      foreignColumns: [branches.businessId, branches.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'fk_branch_media_file_tenant',
      columns: [table.businessId, table.mediaFileId],
      foreignColumns: [mediaFiles.businessId, mediaFiles.id],
    }).onDelete('restrict'),
  ],
);

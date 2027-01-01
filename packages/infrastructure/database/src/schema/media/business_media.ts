import { foreignKey, index, pgEnum, pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { businesses } from '../business/businesses.js';
import { helperTimeStamp } from '../shared/index.js';
import { mediaFiles } from './media_files.js';

export const businessMediaPurposeEnum = pgEnum('business_media_purpose', ['logo']);

export const businessMedia = pgTable(
  'business_media',
  {
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    mediaFileId: uuid('media_file_id').notNull(),
    purpose: businessMediaPurposeEnum('purpose').notNull(),
    ...helperTimeStamp,
  },
  (table) => [
    primaryKey({ columns: [table.businessId, table.purpose] }),
    index('idx_business_media_file').on(table.mediaFileId),
    foreignKey({
      name: 'fk_business_media_file_tenant',
      columns: [table.businessId, table.mediaFileId],
      foreignColumns: [mediaFiles.businessId, mediaFiles.id],
    }).onDelete('restrict'),
  ],
);

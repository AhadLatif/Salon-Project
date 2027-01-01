import type { SearchMarketplaceQuery } from './search-marketplace.query.js';

export type { SearchMarketplaceQuery };

export interface PublicOpeningHourDto {
  id: string;
  branchId: string;
  dayOfWeek: number;
  isClosed: boolean;
  opensAt: string | null;
  closesAt: string | null;
}

export interface PublicServiceMediaDto {
  mediaFileId: string;
  purpose: 'cover_image' | 'gallery_image';
  sortOrder: number;
  isPrimary: boolean;
  url: string;
}

export interface PublicServiceDto {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  defaultPrice: string;
  categoryId: string | null;
  categoryName: string | null;
  coverImageUrl: string | null;
  media?: PublicServiceMediaDto[];
}

export interface PublicStaffPortfolioItemDto {
  mediaFileId: string;
  serviceId: string | null;
  caption: string | null;
  displayOrder: number;
  url: string;
}

export interface PublicStaffDto {
  id: string;
  displayName: string;
  jobTitle: string | null;
  biography: string | null;
  avatarUrl: string | null;
  portfolio?: PublicStaffPortfolioItemDto[];
}

export interface PublicBranchMediaDto {
  mediaFileId: string;
  purpose: 'cover_image' | 'gallery_image';
  sortOrder: number;
  isPrimary: boolean;
  url: string;
}

export interface BranchRating {
  reviewCount: number;
  averageRating: number | null;
}
export interface PublicBranchDto extends BranchRating {
  id: string;
  name: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  countryCode: string;
  latitude: string | null;
  longitude: string | null;
  timezone: string;
  currency: string;
  coverImageUrl: string | null;
  gallery?: PublicBranchMediaDto[];
  openingHours?: PublicOpeningHourDto[];
}

export interface PublicBusinessProfileDto {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  socialLinks: Record<string, string> | null;
  branches: PublicBranchDto[];
  services?: PublicServiceDto[];
  staff?: PublicStaffDto[];
}

export interface SearchItemDto extends BranchRating {
  businessId: string;
  businessName: string;
  businessSlug: string;
  logoUrl: string | null;
  branchId: string;
  branchName: string;
  coverImageUrl: string | null;
  city: string;
  addressLine1: string;
  latitude: string | null;
  longitude: string | null;
  distanceMeters: number | null;
}

export interface IMarketplaceQueryService {
  /**
   * Retrieves an active, published business and its published branches by slug.
   */
  getBusinessProfileBySlug(slug: string): Promise<PublicBusinessProfileDto | null>;

  /**
   * Retrieves a paginated list of active, published businesses ordered deterministically.
   */
  listBusinesses(
    limit: number,
    offset: number,
  ): Promise<{ items: PublicBusinessProfileDto[]; total: number }>;

  /**
   * Searches published businesses and branches using geographic radius,
   * fuzzy name matching (trigram similarity), and city filters.
   */
  search(params: SearchMarketplaceQuery): Promise<{ items: SearchItemDto[]; total: number }>;

  getBranchSummariesByIds?(branchIds: string[]): Promise<
    Array<{
      branchId: string;
      branchName: string;
      city: string;
      addressLine1: string;
      businessId: string;
      businessName: string;
      businessSlug: string;
    }>
  >;

  /**
   * Verifies both business and branch exist, are active, and are published for public booking (M-03).
   */
  isBranchPubliclyBookable(businessId: string, branchId: string): Promise<boolean>;
}

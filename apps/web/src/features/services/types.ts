export interface ServiceCategory {
  id: string;
  businessId: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PriceType = 'fixed' | 'from' | 'free';

export interface Service {
  id: string;
  businessId: string;
  categoryId: string;
  categoryName?: string | null;
  name: string;
  description: string | null;
  defaultPrice: string;
  defaultDurationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  color: string | null;
  isBookable: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceBranchAssignment {
  serviceId: string;
  branchId: string;
  customPrice?: string | null;
  customDurationMinutes?: number | null;
  isAvailable: boolean;
}

export interface CreateServiceInput {
  categoryId: string;
  name: string;
  description?: string | null;
  defaultPrice: string;
  defaultDurationMinutes: number;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
  color?: string | null;
  isBookable?: boolean;
}

export interface UpdateServiceInput {
  categoryId?: string;
  name?: string;
  description?: string | null;
  defaultPrice?: string;
  defaultDurationMinutes?: number;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
  color?: string | null;
  isBookable?: boolean;
  isActive?: boolean;
}

export interface CreateCategoryInput {
  name: string;
  description?: string | null;
  displayOrder?: number;
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface GetServicesQuery {
  categoryId?: string;
  includeInactive?: boolean;
  search?: string;
}

export const STANDARD_DURATIONS = [
  { value: 15, label: '15min' },
  { value: 30, label: '30min' },
  { value: 45, label: '45min' },
  { value: 60, label: '1h' },
  { value: 75, label: '1h 15min' },
  { value: 90, label: '1h 30min' },
  { value: 105, label: '1h 45min' },
  { value: 120, label: '2h' },
  { value: 150, label: '2h 30min' },
  { value: 180, label: '3h' },
  { value: 240, label: '4h' },
];

export type { PaletteColor } from './color-palette';
export { ColorDot, getServicePalette, PALETTE_COLORS } from './color-palette';

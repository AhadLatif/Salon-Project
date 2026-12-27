export interface BranchOpeningHour {
  dayOfWeek: number;
  shiftName?: string | null;
  isClosed: boolean;
  opensAt: string | null;
  closesAt: string | null;
}

export interface Branch {
  id: string;
  businessId: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  timezone: string;
  currency: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  countryCode: string;
  latitude: string | null;
  longitude: string | null;
  status: 'active' | 'inactive' | 'archived';
  openingHours: BranchOpeningHour[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateBranchInput {
  name: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state?: string | null;
  postalCode?: string | null;
  countryCode: string;
  timezone: string;
  currency: string;
  phoneNumber?: string | null;
  email?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  openingHours: BranchOpeningHour[];
}

export interface UpdateBranchInput {
  latitude?: string | null;
  longitude?: string | null;
  name?: string;
  addressLine1?: string;
  addressLine2?: string | null;
  city?: string;
  state?: string | null;
  postalCode?: string | null;
  countryCode?: string;
  timezone?: string;
  currency?: string;
  phoneNumber?: string | null;
  email?: string | null;
  status?: 'active' | 'inactive' | 'archived';
}

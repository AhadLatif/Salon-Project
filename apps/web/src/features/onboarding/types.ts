import type { BranchPoint } from '@/features/branches/components/branch-pin-picker';

export interface OnboardingOpeningHour {
  dayOfWeek: number; // 1 (Monday) to 7 (Sunday)
  dayName: string;
  isClosed: boolean;
  opensAt: string | null; // "09:00"
  closesAt: string | null; // "19:00"
}

export interface OnboardingBusinessData {
  name: string;
  slug: string;
  category: string;
  additionalCategories?: string[];
  phoneNumber: string;
  email: string;
  description?: string | null;
}

export interface OnboardingBranchData {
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
  openingHours: OnboardingOpeningHour[];
  confirmedPin?: { addressKey: string; point: BranchPoint } | null;
}

export interface OnboardingStarterService {
  name: string;
  categoryName: string;
  durationMinutes: number;
  price: string;
}

export interface OnboardingLaunchCheckpoint {
  business?: {
    id: string;
    name: string;
    slug: string;
    status: string;
    phoneNumber: string | null;
    email: string | null;
    description: string | null;
    socialLinks: Record<string, string> | null;
    logoUrl?: string | null;
  } | null;
  branchId?: string | null;
  categoryId?: string | null;
  createdServiceNames?: string[];
}

export interface OnboardingFormData {
  business: OnboardingBusinessData;
  branch: OnboardingBranchData;
  services: OnboardingStarterService[];
  teamSize: 'solo' | 'small' | 'medium' | 'large';
  checkpoint?: OnboardingLaunchCheckpoint;
}

export interface FreshaCategoryDefinition {
  id: string;
  label: string;
  icon: string;
  defaultServiceName: string;
}

export const FRESHA_BUSINESS_CATEGORIES: FreshaCategoryDefinition[] = [
  {
    id: 'hair_salon',
    label: 'Hair salon',
    icon: 'Scissors',
    defaultServiceName: 'Haircut & Styling',
  },
  { id: 'nails', label: 'Nails', icon: 'Sparkles', defaultServiceName: 'Classic Manicure' },
  {
    id: 'eyebrows_lashes',
    label: 'Eyebrows & lashes',
    icon: 'Eye',
    defaultServiceName: 'Lash Lift & Brow Shape',
  },
  {
    id: 'beauty_salon',
    label: 'Beauty salon',
    icon: 'Heart',
    defaultServiceName: 'Custom Facial Treatment',
  },
  {
    id: 'medspa',
    label: 'Medspa',
    icon: 'Sparkle',
    defaultServiceName: 'Skin Rejuvenation Therapy',
  },
  {
    id: 'barber',
    label: 'Barber',
    icon: 'Armchair',
    defaultServiceName: 'Classic Haircut & Hot Towel Shave',
  },
  {
    id: 'massage',
    label: 'Massage',
    icon: 'Hand',
    defaultServiceName: 'Deep Tissue Massage (60 min)',
  },
  {
    id: 'spa_sauna',
    label: 'Spa & sauna',
    icon: 'Bath',
    defaultServiceName: 'Full Body Spa Session',
  },
  {
    id: 'waxing_salon',
    label: 'Waxing salon',
    icon: 'Zap',
    defaultServiceName: 'Full Body Waxing',
  },
  {
    id: 'tattooing_piercing',
    label: 'Tattooing & piercing',
    icon: 'PenTool',
    defaultServiceName: 'Consultation & Piercing',
  },
  {
    id: 'tanning_studio',
    label: 'Tanning studio',
    icon: 'Sun',
    defaultServiceName: 'Full Spray Tan Glow',
  },
  {
    id: 'fitness_recovery',
    label: 'Fitness & recovery',
    icon: 'Activity',
    defaultServiceName: 'Recovery & Compression Session',
  },
  {
    id: 'physical_therapy',
    label: 'Physical therapy',
    icon: 'Stethoscope',
    defaultServiceName: 'Physical Assessment & Therapy',
  },
  {
    id: 'health_practice',
    label: 'Health practice',
    icon: 'Plus',
    defaultServiceName: 'General Wellness Consultation',
  },
  {
    id: 'pet_grooming',
    label: 'Pet grooming',
    icon: 'PawPrint',
    defaultServiceName: 'Full Bath & Groom',
  },
];

export const SALON_CATEGORIES = FRESHA_BUSINESS_CATEGORIES.map((c) => ({
  id: c.id,
  label: c.label,
}));

export const DEFAULT_OPENING_HOURS: OnboardingOpeningHour[] = [
  { dayOfWeek: 1, dayName: 'Monday', isClosed: false, opensAt: '09:00', closesAt: '19:00' },
  { dayOfWeek: 2, dayName: 'Tuesday', isClosed: false, opensAt: '09:00', closesAt: '19:00' },
  { dayOfWeek: 3, dayName: 'Wednesday', isClosed: false, opensAt: '09:00', closesAt: '19:00' },
  { dayOfWeek: 4, dayName: 'Thursday', isClosed: false, opensAt: '09:00', closesAt: '19:00' },
  { dayOfWeek: 5, dayName: 'Friday', isClosed: false, opensAt: '09:00', closesAt: '19:00' },
  { dayOfWeek: 6, dayName: 'Saturday', isClosed: false, opensAt: '09:00', closesAt: '18:00' },
  { dayOfWeek: 7, dayName: 'Sunday', isClosed: true, opensAt: null, closesAt: null },
];

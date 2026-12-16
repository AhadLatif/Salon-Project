export const sections = [
  { name: 'Studios' },
  { name: 'Hair & beauty' },
  { name: 'Wellness' },
] as const;

export const supportedMarket = { city: 'Lahore', country: 'Pakistan' } as const;

export const discoveryTreatments = [
  'Hair',
  'Barber',
  'Facial',
  'Threading',
  'Nail',
  'Lash',
  'Massage',
  'Bridal Makeup',
] as const;

export const budgetPresets = ['1000', '2500', '5000', '10000', '25000'] as const;

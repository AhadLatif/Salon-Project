// Destination choices are curated independently of salon publication and inventory.
export const marketplaceCities = [
  {
    id: 'islamabad',
    name: 'Islamabad',
    countryCode: 'PK',
    center: { lat: 33.694, lng: 73.06 },
    aliases: [],
  },
  {
    id: 'lahore',
    name: 'Lahore',
    countryCode: 'PK',
    center: { lat: 31.52, lng: 74.35 },
    aliases: ['model town tehsil', 'lahore district'],
  },
] as const;

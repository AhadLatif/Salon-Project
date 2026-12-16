export const marketplaceTimeZone = 'Asia/Karachi';
export const marketplaceTimeLabel = 'Pakistan time (PKT)';

const pkr = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  currencyDisplay: 'code',
  maximumFractionDigits: 0,
});

export const formatPkr = (amount: number) => pkr.format(amount);

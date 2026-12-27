import type { BranchEntity } from '../entities/branch.entity.js';

type BranchAddress = Pick<BranchEntity, 'addressLine1' | 'city' | 'countryCode'>;

export function hasBranchAddressChanged(before: BranchAddress, after: BranchAddress): boolean {
  return (
    before.addressLine1.trim() !== after.addressLine1.trim() ||
    before.city.trim().toLowerCase() !== after.city.trim().toLowerCase() ||
    before.countryCode.trim().toUpperCase() !== after.countryCode.trim().toUpperCase()
  );
}

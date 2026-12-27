import type { IBranchAddressLookup } from '../ports/branch-address-lookup.port.js';

export class FindBranchAddressUseCase {
  constructor(private readonly lookup: IBranchAddressLookup) {}

  async execute(point: { latitude: number; longitude: number }, signal?: AbortSignal) {
    const address = await this.lookup.reverseAddress(point, signal);
    if (!address) return null;
    const { label, addressLine1, city, countryCode, state, postalCode } = address;
    return { label, addressLine1, city, countryCode, state, postalCode };
  }
}

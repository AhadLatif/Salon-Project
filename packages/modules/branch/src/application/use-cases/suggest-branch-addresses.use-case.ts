import type {
  AddressLookupInput,
  IBranchAddressLookup,
} from '../ports/branch-address-lookup.port.js';

export class SuggestBranchAddressesUseCase {
  constructor(private readonly lookup: IBranchAddressLookup) {}

  async execute(input: AddressLookupInput, signal?: AbortSignal) {
    // A lookup never publishes a branch or confirms a geocoder's point as its entrance.
    const suggestions = await this.lookup.suggestAddresses(input, signal);
    return suggestions.map(({ label, addressLine1, city, state, postalCode, point }) => ({
      label,
      addressLine1,
      city,
      state,
      postalCode,
      point,
    }));
  }
}

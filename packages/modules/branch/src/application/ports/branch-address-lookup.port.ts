export interface AddressLookupInput {
  query: string;
  countryCode: string;
  city?: string | undefined;
}

export interface IBranchAddressLookup {
  reverseAddress(
    point: { latitude: number; longitude: number },
    signal?: AbortSignal,
  ): Promise<{
    label: string;
    addressLine1: string;
    city: string;
    countryCode: string;
    state: string | null;
    postalCode: string | null;
  } | null>;

  suggestAddresses(
    input: AddressLookupInput,
    signal?: AbortSignal,
  ): Promise<
    Array<{
      label: string;
      addressLine1: string;
      city: string | null;
      state: string | null;
      postalCode: string | null;
      point: { latitude: number; longitude: number } | null;
    }>
  >;
}

import { describe, expect, it } from 'vitest';
import {
  branchAddressKey,
  branchFormSchema,
  confirmedPinPayload,
} from '../components/branch-editor-schema';

const branch = branchFormSchema.parse({
  name: 'Gulberg Salon',
  addressLine1: 'MM Alam Road',
  city: 'Lahore',
  countryCode: 'PK',
  timezone: 'Asia/Karachi',
  currency: 'PKR',
  status: 'active',
  confirmedPin: null,
});
const confirmedPin = {
  addressKey: branchAddressKey(branch.addressLine1, branch.city, branch.countryCode),
  point: { latitude: 31.53, longitude: 74.36 },
};

describe('branch pin save payload', () => {
  it('includes both coordinates after confirming a pin for the current address', () => {
    expect(confirmedPinPayload({ ...branch, confirmedPin })).toEqual({
      latitude: '31.530000',
      longitude: '74.360000',
    });
  });

  it('omits coordinates when the owner did not confirm a pin', () => {
    expect(confirmedPinPayload(branch)).toEqual({});
  });

  it.each([
    { addressLine1: 'Jinnah Avenue' },
    { city: 'Islamabad' },
    { countryCode: 'GB' },
  ])('omits a confirmed pin after changing the address to %o', (change) => {
    expect(confirmedPinPayload({ ...branch, confirmedPin, ...change })).toEqual({});
  });
});

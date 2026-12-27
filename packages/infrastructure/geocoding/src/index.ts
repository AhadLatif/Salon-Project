import { createHmac, randomBytes } from 'node:crypto';
import { BlockList, isIP } from 'node:net';
import { ServiceUnavailableError, TooManyRequestsError } from '@salon/shared';
import { z } from 'zod';
import { LookupCache } from './lookup-cache.js';

// Leave room for the API response within the browser's eight-second lookup budget.
const PROVIDER_TIMEOUT_MS = 6_000;
const DAY_MS = 24 * 60 * 60 * 1000;

class DailyRequestBudget {
  private used = 0;
  private resetsAt = 0;

  constructor(private readonly limit: number) {}

  take(): void {
    const now = Date.now();
    if (now >= this.resetsAt) {
      this.used = 0;
      this.resetsAt = now + DAY_MS;
    }
    if (this.used >= this.limit) throw new TooManyRequestsError();
    this.used++;
  }
}

const optionalText = z.string().trim().nullish();
const responseSchema = z.object({
  results: z
    .array(
      z.object({
        formatted: z.string().trim().min(1),
        address_line1: z.string().trim().min(1),
        country_code: z.string().length(2),
        city: optionalText,
        state: optionalText,
        postcode: optionalText,
        street: optionalText,
        housenumber: optionalText,
        lat: z.number().min(-90).max(90).optional().catch(undefined),
        lon: z.number().min(-180).max(180).optional().catch(undefined),
      }),
    )
    .max(5),
});

const placeResponseSchema = z.object({ results: z.array(z.unknown()).max(5) });
const placeSchema = z.object({
  formatted: z.string().trim().min(1).max(300),
  country_code: z.string().length(2),
  city: optionalText,
  county: optionalText,
  district: optionalText,
  result_type: z.enum(['suburb', 'district', 'locality', 'amenity', 'building', 'street']),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

type Place = { label: string; lat: number; lng: number; localities: string[] };
type IpCity = { city: string; countryCode: string };
const ipCacheKey = randomBytes(32);
const privateAddresses = new BlockList();
privateAddresses.addSubnet('0.0.0.0', 8);
privateAddresses.addSubnet('10.0.0.0', 8);
privateAddresses.addSubnet('100.64.0.0', 10);
privateAddresses.addSubnet('127.0.0.0', 8);
privateAddresses.addSubnet('169.254.0.0', 16);
privateAddresses.addSubnet('172.16.0.0', 12);
privateAddresses.addSubnet('192.168.0.0', 16);
privateAddresses.addSubnet('224.0.0.0', 3);
privateAddresses.addAddress('::', 'ipv6');
privateAddresses.addAddress('::1', 'ipv6');
privateAddresses.addSubnet('fc00::', 7, 'ipv6');
privateAddresses.addSubnet('fe80::', 10, 'ipv6');

const ipCityResponse = z.object({
  city: z.object({ name: z.string().trim().min(1) }).optional(),
  country: z.object({ iso_code: z.string().length(2) }).optional(),
});

export class GeoapifyAdapter {
  private readonly publicPlaces = new LookupCache<Place[]>(5 * 60_000, 250);
  private readonly ipCities = new LookupCache<IpCity | null>(60 * 60_000, 500);
  private readonly placeBudget: DailyRequestBudget;
  private readonly startingCityBudget: DailyRequestBudget;

  constructor(
    private readonly apiKey: string | undefined,
    budgets: { placeSuggestions?: number; startingCity?: number } = {},
  ) {
    // Keep separate ceilings so marketplace lookups leave room for partner addresses.
    this.placeBudget = new DailyRequestBudget(budgets.placeSuggestions ?? 1000);
    this.startingCityBudget = new DailyRequestBudget(budgets.startingCity ?? 500);
  }

  async suggestAddresses(
    input: { query: string; countryCode: string; city?: string | undefined },
    signal?: AbortSignal,
  ) {
    const country = input.countryCode.toLowerCase();
    const { results } = await this.lookup(
      'autocomplete',
      {
        text: input.city ? [input.query, input.city].join(', ') : input.query,
        filter: `countrycode:${country}`,
        bias: `countrycode:${country}`,
        limit: '5',
      },
      responseSchema,
      signal,
    );
    return results
      .filter(
        (row) => row.country_code.toLowerCase() === country && row.address_line1.length <= 255,
      )
      .filter((row, index, rows) => rows.findIndex((r) => r.formatted === row.formatted) === index)
      .map((row) => ({
        label: row.formatted,
        addressLine1: row.address_line1,
        city: row.city || null,
        state: row.state || null,
        postalCode: row.postcode || null,
        point:
          row.lat !== undefined && row.lon !== undefined
            ? { latitude: row.lat, longitude: row.lon }
            : null,
      }));
  }

  async suggestPlaces(
    input: { query: string; countryCode: string; proximity?: { lat: number; lng: number } },
    signal?: AbortSignal,
  ) {
    const query = input.query.trim().replace(/\s+/g, ' ');
    const key = JSON.stringify([
      input.countryCode.toUpperCase(),
      input.proximity,
      query.toLowerCase(),
    ]);
    return this.publicPlaces.get(
      key,
      (signal) => this.fetchPlaces({ ...input, query }, signal),
      signal,
    );
  }

  async locateIpCity(address: string, signal?: AbortSignal): Promise<IpCity | null> {
    const ip = address.replace(/^::ffff:/i, '');
    const family = isIP(ip);
    if (!this.apiKey || !family || privateAddresses.check(ip, family === 6 ? 'ipv6' : 'ipv4'))
      return null;
    const key = createHmac('sha256', ipCacheKey).update(ip).digest('hex');
    try {
      return await this.ipCities.get(
        key,
        async (requestSignal) => {
          const url = new URL('https://api.geoapify.com/v1/ipinfo');
          url.search = new URLSearchParams({ ip, apiKey: this.apiKey ?? '' }).toString();
          requestSignal.throwIfAborted();
          this.startingCityBudget.take();
          const response = await fetch(url, {
            signal: AbortSignal.any([requestSignal, AbortSignal.timeout(800)]),
            redirect: 'error',
          });
          if (!response.ok) throw new Error('IP city lookup unavailable');
          const { city, country } = ipCityResponse.parse(await response.json());
          return city && country
            ? { city: city.name, countryCode: country.iso_code.toUpperCase() }
            : null;
        },
        signal,
      );
    } catch {
      return null;
    }
  }

  private async fetchPlaces(
    input: { query: string; countryCode: string; proximity?: { lat: number; lng: number } },
    signal: AbortSignal,
  ): Promise<Place[]> {
    const country = input.countryCode.toLowerCase();
    const { proximity } = input;
    const { results } = await this.lookup(
      'autocomplete',
      {
        text: input.query,
        filter: `countrycode:${country}`,
        // Geoapify expects longitude before latitude.
        bias: proximity ? `proximity:${proximity.lng},${proximity.lat}` : `countrycode:${country}`,
        limit: '5',
      },
      placeResponseSchema,
      signal,
      this.placeBudget,
    );
    const places = new Map<
      string,
      { label: string; lat: number; lng: number; localities: string[] }
    >();
    for (const result of results) {
      const parsed = placeSchema.safeParse(result);
      if (!parsed.success || parsed.data.country_code.toLowerCase() !== country) continue;
      const { formatted: label, lat, lon: lng } = parsed.data;
      const localities = [parsed.data.city, parsed.data.county, parsed.data.district].filter(
        (name): name is string => Boolean(name),
      );
      places.set(JSON.stringify([label, lat, lng]), { label, lat, lng, localities });
    }
    return [...places.values()];
  }

  async reverseAddress(point: { latitude: number; longitude: number }, signal?: AbortSignal) {
    const {
      results: [result],
    } = await this.lookup(
      'reverse',
      {
        lat: String(point.latitude),
        lon: String(point.longitude),
        limit: '1',
      },
      responseSchema,
      signal,
    );
    if (!result?.street || !result.city || !/^[a-z]{2}$/i.test(result.country_code)) return null;
    const addressLine1 = result.housenumber
      ? `${result.housenumber} ${result.street}`
      : result.street;
    if (addressLine1.length > 255 || result.city.length > 100) return null;
    return {
      label: result.formatted,
      addressLine1,
      city: result.city,
      countryCode: result.country_code.toUpperCase(),
      state: result.state && result.state.length <= 100 ? result.state : null,
      postalCode: result.postcode && result.postcode.length <= 20 ? result.postcode : null,
    };
  }

  private async lookup<T>(
    kind: 'autocomplete' | 'reverse',
    params: Record<string, string>,
    schema: z.ZodType<T>,
    signal?: AbortSignal,
    budget?: DailyRequestBudget,
  ) {
    // Preserve a safe diagnostic cause without retaining the provider URL or its raw error.
    const unavailable = (reason: string, upstreamStatus?: number) =>
      new ServiceUnavailableError('Address suggestions are temporarily unavailable.', {
        provider: 'geoapify',
        reason,
        ...(upstreamStatus === undefined ? {} : { upstreamStatus }),
      });
    if (!this.apiKey) throw unavailable('missing_api_key');
    const url = new URL(`https://api.geoapify.com/v1/geocode/${kind}`);
    url.search = new URLSearchParams({ ...params, apiKey: this.apiKey, format: 'json' }).toString();
    const timeout = AbortSignal.timeout(PROVIDER_TIMEOUT_MS);
    try {
      signal?.throwIfAborted();
      budget?.take();
      const response = await fetch(url, {
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        redirect: 'error',
      });
      if (response.status === 429) throw new TooManyRequestsError();
      if (!response.ok) throw unavailable('upstream_http_error', response.status);
      return schema.parse(await response.json());
    } catch (error) {
      if (error instanceof TooManyRequestsError || error instanceof ServiceUnavailableError) {
        throw error;
      }
      if (signal?.aborted) throw unavailable('canceled');
      if (timeout.aborted) throw unavailable('timeout');
      if (error instanceof z.ZodError || error instanceof SyntaxError) {
        throw unavailable('invalid_response');
      }
      const cause = error instanceof Error ? error.cause : undefined;
      if (cause && typeof cause === 'object' && 'code' in cause) {
        if (cause.code === 'ETIMEDOUT' || cause.code === 'UND_ERR_CONNECT_TIMEOUT') {
          throw unavailable('connection_timeout');
        }
        if (cause.code === 'ENOTFOUND' || cause.code === 'EAI_AGAIN') {
          throw unavailable('dns_error');
        }
      }
      throw unavailable('network_error');
    }
  }
}

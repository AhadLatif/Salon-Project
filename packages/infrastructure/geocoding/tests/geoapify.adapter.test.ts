import { ServiceUnavailableError, TooManyRequestsError } from '@salon/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeoapifyAdapter } from '../src/index.js';

describe('Geoapify address lookup', () => {
  const input = { query: 'MM Alam & Co', countryCode: 'PK', city: 'Lahore' };
  const adapter = new GeoapifyAdapter('fixture-key');
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('encodes the query, filters by country and returns only selected fields', async () => {
    const row = {
      formatted: 'MM Alam Road, Lahore',
      address_line1: 'MM Alam Road',
      country_code: 'pk',
      state: 'Punjab',
      place_id: 'private',
      lat: 31.52,
      lon: 74.36,
    };
    const get = vi
      .fn()
      .mockResolvedValue(Response.json({ results: [row, row, { ...row, country_code: 'us' }] }));
    vi.stubGlobal('fetch', get);
    expect(await adapter.suggestAddresses(input)).toEqual([
      {
        label: row.formatted,
        addressLine1: row.address_line1,
        state: 'Punjab',
        city: null,
        postalCode: null,
        point: { latitude: 31.52, longitude: 74.36 },
      },
    ]);
    const url: URL = get.mock.calls[0]?.[0];
    expect(url.origin).toBe('https://api.geoapify.com');
    expect(url.searchParams.get('text')).toBe('MM Alam & Co, Lahore');
    expect(url.searchParams.get('filter')).toBe('countrycode:pk');
    expect(get.mock.calls[0]?.[1].signal).toBeInstanceOf(AbortSignal);
  });

  it('uses one city-biased request for areas and landmarks and skips unusable results', async () => {
    const area = {
      formatted: 'Gulberg, Lahore',
      city: 'Lahore',
      result_type: 'suburb',
      country_code: 'pk',
      lat: 31.52,
      lon: 74.36,
    };
    const landmark = {
      ...area,
      formatted: 'Liberty Market, Lahore',
      result_type: 'amenity',
      lat: 31.51,
    };
    const get = vi.fn().mockResolvedValue(
      Response.json({
        results: [
          area,
          landmark,
          area,
          { ...area, country_code: 'in' },
          { ...landmark, lon: null },
        ],
      }),
    );
    vi.stubGlobal('fetch', get);

    await expect(
      adapter.suggestPlaces({
        query: 'Gulberg',
        countryCode: 'PK',
        proximity: { lat: 31.52, lng: 74.35 },
      }),
    ).resolves.toEqual([
      { label: 'Gulberg, Lahore', lat: 31.52, lng: 74.36, localities: ['Lahore'] },
      { label: 'Liberty Market, Lahore', lat: 31.51, lng: 74.36, localities: ['Lahore'] },
    ]);
    expect(get).toHaveBeenCalledTimes(1);
    const url: URL = get.mock.calls[0]?.[0];
    expect(url.searchParams.get('text')).toBe('Gulberg');
    expect(url.searchParams.get('filter')).toBe('countrycode:pk');
    expect(url.searchParams.get('bias')).toBe('proximity:74.35,31.52');
    expect(url.searchParams.get('type')).toBeNull();
  });

  it('shares concurrent and repeated public place requests but separates bias scopes', async () => {
    const provider = vi.fn().mockImplementation(async () => Response.json({ results: [] }));
    vi.stubGlobal('fetch', provider);
    const adapter = new GeoapifyAdapter('fixture-key');
    const lookup = { query: 'Centaurus   Mall', countryCode: 'PK' };
    await Promise.all([adapter.suggestPlaces(lookup), adapter.suggestPlaces(lookup)]);
    await adapter.suggestPlaces({ ...lookup, query: 'centaurus mall' });
    expect(provider).toHaveBeenCalledTimes(1);
    await adapter.suggestPlaces({ ...lookup, proximity: { lat: 33.7, lng: 73.05 } });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it('serves cached landmark suggestions after the upstream budget is spent', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const provider = vi.fn(async () => Response.json({ results: [] }));
    vi.stubGlobal('fetch', provider);
    const adapter = new GeoapifyAdapter('fixture-key', { placeSuggestions: 1 });
    const cached = { query: 'Centaurus Mall', countryCode: 'PK' };
    const uncached = { ...cached, query: 'Liberty Market' };

    await Promise.all([adapter.suggestPlaces(cached), adapter.suggestPlaces(cached)]);
    await expect(adapter.suggestPlaces(uncached)).rejects.toBeInstanceOf(TooManyRequestsError);
    await expect(adapter.suggestPlaces(cached)).resolves.toEqual([]);
    expect(provider).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
    await expect(adapter.suggestPlaces(uncached)).resolves.toEqual([]);
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it('skips private IPs and reuses a successful city lookup without sharing the IP with the browser', async () => {
    const provider = vi.fn().mockResolvedValue(
      Response.json({
        city: { name: 'Lahore' },
        country: { iso_code: 'PK' },
      }),
    );
    vi.stubGlobal('fetch', provider);
    const adapter = new GeoapifyAdapter('fixture-key');
    await expect(adapter.locateIpCity('::ffff:127.0.0.1')).resolves.toBeNull();
    await expect(adapter.locateIpCity('192.168.1.50')).resolves.toBeNull();
    expect(provider).not.toHaveBeenCalled();
    await expect(adapter.locateIpCity('8.8.8.8')).resolves.toEqual({
      city: 'Lahore',
      countryCode: 'PK',
    });
    await expect(adapter.locateIpCity('8.8.8.8')).resolves.toEqual({
      city: 'Lahore',
      countryCode: 'PK',
    });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(provider.mock.calls[0]?.[0].searchParams.get('ip')).toBe('8.8.8.8');
  });

  it('uses the starting-city budget only for upstream calls and falls back on an uncached miss', async () => {
    const provider = vi.fn(async () =>
      Response.json({ city: { name: 'Lahore' }, country: { iso_code: 'PK' } }),
    );
    vi.stubGlobal('fetch', provider);
    const adapter = new GeoapifyAdapter('fixture-key', { startingCity: 1 });
    const city = { city: 'Lahore', countryCode: 'PK' };

    await expect(adapter.locateIpCity('127.0.0.1')).resolves.toBeNull();
    await expect(adapter.locateIpCity('8.8.8.8')).resolves.toEqual(city);
    await expect(adapter.locateIpCity('8.8.4.4')).resolves.toBeNull();
    await expect(adapter.locateIpCity('8.8.8.8')).resolves.toEqual(city);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it('looks up the device point once and ignores matches without a street', async () => {
    const row = {
      formatted: 'MM Alam Road, Lahore, Pakistan',
      address_line1: 'Nearby Shop',
      country_code: 'pk',
      city: 'Lahore',
      street: 'MM Alam Road',
      lat: 31.52,
      lon: 74.36,
    };
    const get = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ results: [row] }))
      .mockResolvedValueOnce(Response.json({ results: [{ ...row, street: null }] }));
    vi.stubGlobal('fetch', get);
    const point = { latitude: 31.53, longitude: 74.35 };
    expect(await adapter.reverseAddress(point)).toEqual({
      label: row.formatted,
      addressLine1: 'MM Alam Road',
      city: 'Lahore',
      countryCode: 'PK',
      state: null,
      postalCode: null,
    });
    const url: URL = get.mock.calls[0]?.[0];
    expect(url.pathname).toBe('/v1/geocode/reverse');
    expect(url.searchParams.get('lat')).toBe('31.53');
    expect(url.searchParams.get('lon')).toBe('74.35');
    expect(get).toHaveBeenCalledTimes(1);
    await expect(adapter.reverseAddress(point)).resolves.toBeNull();
  });
  it('returns an empty list only for valid empty results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ results: [] })));
    expect(await adapter.suggestAddresses(input)).toEqual([]);
  });
  it('keeps the address when the provider point is missing or invalid', async () => {
    const row = {
      formatted: 'MM Alam Road, Lahore',
      address_line1: 'MM Alam Road',
      country_code: 'pk',
      lat: 31.52,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          results: [row, { ...row, formatted: 'Gulberg, Lahore', lon: 200 }],
        }),
      ),
    );
    const suggestions = await adapter.suggestAddresses(input);
    expect(suggestions.map(({ label, point }) => ({ label, point }))).toEqual([
      { label: row.formatted, point: null },
      { label: 'Gulberg, Lahore', point: null },
    ]);
  });
  it('aborts the provider fetch when the caller cancels', async () => {
    const request = new AbortController();
    const get = vi.fn((_url: URL, options: RequestInit) => {
      const signal = options.signal;
      if (!signal) throw new Error('Expected a fetch signal');
      return new Promise<Response>((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
    });
    vi.stubGlobal('fetch', get);
    const response = adapter.suggestAddresses(input, request.signal);
    request.abort();
    await expect(response).rejects.toThrow(ServiceUnavailableError);
    expect(get.mock.calls[0]?.[1].signal?.aborted).toBe(true);
  });
  it('accepts a response just after four seconds and still bounds a stalled lookup', async () => {
    vi.useFakeTimers();
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const deadline = new AbortController();
      setTimeout(() => deadline.abort(), ms);
      return deadline.signal;
    });

    const fetchFromProvider = vi.fn((_url: URL, options: RequestInit) => {
      const signal = options.signal;
      if (!signal) throw new Error('Expected a fetch signal');
      return new Promise<Response>((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        if (fetchFromProvider.mock.calls.length === 1) {
          setTimeout(() => resolve(Response.json({ results: [] })), 4500);
        }
      });
    });
    vi.stubGlobal('fetch', fetchFromProvider);

    const slow = expect(adapter.suggestAddresses(input)).resolves.toEqual([]);
    await vi.advanceTimersByTimeAsync(4500);
    await slow;

    const stalled = expect(adapter.suggestAddresses(input)).rejects.toMatchObject({
      cause: { provider: 'geoapify', reason: 'timeout' },
    });
    await vi.advanceTimersByTimeAsync(6000);
    await stalled;
    expect(fetchFromProvider).toHaveBeenCalledTimes(2);
  });
  it('fails locally without credentials', async () => {
    const get = vi.fn();
    vi.stubGlobal('fetch', get);
    await expect(new GeoapifyAdapter(undefined).suggestAddresses(input)).rejects.toMatchObject({
      cause: { provider: 'geoapify', reason: 'missing_api_key' },
    });
    expect(get).not.toHaveBeenCalled();
  });
  it('distinguishes upstream failures without leaking raw provider data', async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(Response.json({ results: [{ formatted: 27 }] }))
      .mockRejectedValueOnce(
        new TypeError('Connection failed: fixture-key', { cause: { code: 'ETIMEDOUT' } }),
      )
      .mockResolvedValueOnce(new Response('fixture-key', { status: 403 }));
    vi.stubGlobal('fetch', get);
    await expect(adapter.suggestAddresses(input)).rejects.toThrow(TooManyRequestsError);
    const causes = [
      { provider: 'geoapify', reason: 'invalid_response' },
      { provider: 'geoapify', reason: 'connection_timeout' },
      { provider: 'geoapify', reason: 'upstream_http_error', upstreamStatus: 403 },
    ];
    for (const cause of causes) {
      const error = await adapter.suggestAddresses(input).catch((failure: unknown) => failure);
      expect(error).toBeInstanceOf(ServiceUnavailableError);
      expect(error).toMatchObject({ message: 'Address suggestions are temporarily unavailable.' });
      expect((error as Error).cause).toEqual(cause);
    }
    expect(get).toHaveBeenCalledTimes(4);
  });
});

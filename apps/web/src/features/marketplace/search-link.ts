export function marketplaceSearchHref(
  treatment: string,
  city: string,
  openLocation = false,
): string {
  const params = new URLSearchParams();
  const query = treatment.trim();
  if (query.length >= 3 && query !== 'All treatments') params.set('q', query);
  if (city) params.set('city', city);
  if (openLocation) params.set('where', '1');
  return params.size ? `/search?${params}` : '/search';
}

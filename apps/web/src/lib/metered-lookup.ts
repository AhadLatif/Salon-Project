export const LOOKUP_DEBOUNCE_MS = 450;
const LOOKUP_REUSE_MS = 30_000;

export const meteredLookupOptions = {
  networkMode: 'always',
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  staleTime: LOOKUP_REUSE_MS,
  gcTime: LOOKUP_REUSE_MS,
} as const;

export async function withLookupDeadline<T>(
  signal: AbortSignal,
  lookup: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const request = new AbortController();
  const cancel = () => request.abort();
  signal.addEventListener('abort', cancel, { once: true });
  if (signal.aborted) cancel();
  // Keep optional lookups bounded on browsers that lack AbortSignal.any().
  const timeout = setTimeout(cancel, 8_000);
  try {
    return await lookup(request.signal);
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
  }
}

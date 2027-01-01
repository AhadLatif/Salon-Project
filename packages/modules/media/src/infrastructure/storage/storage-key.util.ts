/**
 * Shared key normalization and public URL formatting for storage adapters.
 * Rejects path traversal segments, backslashes, leading slashes, and control characters.
 */
export function assertValidStorageKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length === 0 || trimmed !== key) {
    throw new Error('Invalid storage key: key must be non-empty without surrounding whitespace.');
  }

  if (trimmed.startsWith('/') || trimmed.includes('\\')) {
    throw new Error('Invalid storage key: absolute paths and backslashes are not allowed.');
  }

  for (const char of trimmed) {
    const code = char.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) {
      throw new Error('Invalid storage key: control characters are not allowed.');
    }
  }

  const segments = trimmed.split('/');
  if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
    throw new Error('Invalid storage key: empty or relative traversal segments are not allowed.');
  }

  return trimmed;
}

export function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim();
  if (trimmed.length === 0) {
    throw new Error('Storage publicBaseUrl must be a non-empty URL.');
  }
  return trimmed.replace(/\/+$/, '');
}

export function joinPublicUrl(normalizedBaseUrl: string, validatedKey: string): string {
  return `${normalizedBaseUrl}/${validatedKey}`;
}

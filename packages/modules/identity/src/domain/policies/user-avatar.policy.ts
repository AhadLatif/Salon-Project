const MANAGED_AVATAR_FILENAME_PATTERN =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|jpeg|png|webp)$/i;

/**
 * Safely extracts the managed media UUID from a user's persisted `avatarUrl` when it follows
 * the platform-managed personal storage key suffix `/users/{userId}/{mediaId}.{ext}`.
 *
 * Returns `null` for external URLs, malformed values, non-UUID filenames, or paths belonging
 * to a different user so callers never attempt cross-user or non-managed deletions.
 */
export function extractManagedUserAvatarMediaId(
  avatarUrl: string | null | undefined,
  userId: string,
): string | null {
  if (!avatarUrl || !userId) {
    return null;
  }

  let pathname: string;
  if (avatarUrl.includes('://')) {
    try {
      pathname = new URL(avatarUrl).pathname;
    } catch {
      return null;
    }
  } else {
    pathname = avatarUrl.split(/[?#]/, 1)[0] ?? '';
  }

  const segments = pathname.split('/');
  if (segments.length < 3) {
    return null;
  }

  const usersSegment = segments[segments.length - 3];
  const ownerSegment = segments[segments.length - 2];
  const filename = segments[segments.length - 1] ?? '';

  if (usersSegment !== 'users' || ownerSegment !== userId) {
    return null;
  }

  const match = MANAGED_AVATAR_FILENAME_PATTERN.exec(filename);
  return match?.[1] ?? null;
}

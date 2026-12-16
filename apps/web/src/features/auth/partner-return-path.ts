const workspaceOrigin = 'https://workspace.invalid';
const partnerAuthRoutes = new Set(['/partner/login', '/partner/register', '/partner/verify']);

export function getPartnerReturnPath(value: string | null): string | null {
  if (!value?.startsWith('/partner/')) return null;
  try {
    const url = new URL(value, workspaceOrigin);
    const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '');
    if (
      url.origin !== workspaceOrigin ||
      !pathname.startsWith('/partner/') ||
      partnerAuthRoutes.has(pathname.toLowerCase()) ||
      pathname.includes('\\') ||
      pathname.split('/').some((segment) => segment === '.' || segment === '..')
    )
      return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function getPartnerLoginHref(): string {
  const { pathname, search, hash } = window.location;
  const returnTo = getPartnerReturnPath(`${pathname}${search}${hash}`);
  return returnTo ? `/partner/login?${new URLSearchParams({ returnTo })}` : '/partner/login';
}

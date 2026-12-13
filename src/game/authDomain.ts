// Pure helper to use custom authDomain on production domains proxied via Cloudflare Worker,
// while preserving the default Firebase authDomain on localhost and AI Studio previews.

const CUSTOM_AUTH_PROXY_HOSTS = new Set(['riqo.my.id', 'www.riqo.my.id']);

export function resolveFirebaseAuthDomain(
  hostname: string | undefined,
  defaultAuthDomain: string,
  enableCustomDomain = false
): string {
  if (!enableCustomDomain) {
    return defaultAuthDomain;
  }
  const normalized = (hostname ?? '').trim().toLowerCase();
  if (normalized && CUSTOM_AUTH_PROXY_HOSTS.has(normalized)) {
    return normalized;
  }
  return defaultAuthDomain;
}

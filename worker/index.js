// Cloudflare Worker reverse proxy for Firebase Auth custom domain (riqo.my.id).
// Proxies /__/auth/* and /__/firebase/* to Firebase Hosting so Google Sign-In
// displays "riqo.my.id" instead of "nusantara-purba-id.firebaseapp.com".

export const FIREBASE_AUTH_UPSTREAM_HOST = 'nusantara-purba-id.firebaseapp.com';
const FIREBASE_AUTH_UPSTREAM_ORIGIN = `https://${FIREBASE_AUTH_UPSTREAM_HOST}`;

export function isFirebaseAuthProxyPath(pathname) {
  return pathname.startsWith('/__/auth/') || pathname.startsWith('/__/firebase/');
}

export function rewriteProxyLocation(location, requestOrigin) {
  if (!location) return location;
  if (location.startsWith(FIREBASE_AUTH_UPSTREAM_ORIGIN)) {
    return requestOrigin + location.slice(FIREBASE_AUTH_UPSTREAM_ORIGIN.length);
  }
  return location;
}

function stripUpstreamCookieDomain(cookieHeader) {
  return cookieHeader.replace(/;\s*Domain=[^;]+/gi, '');
}

async function proxyToFirebaseAuth(request, url) {
  const upstreamUrl = new URL(url.pathname + url.search, FIREBASE_AUTH_UPSTREAM_ORIGIN);
  if (upstreamUrl.origin !== FIREBASE_AUTH_UPSTREAM_ORIGIN) {
    return new Response('Bad Request', { status: 400 });
  }

  const forwardHeaders = new Headers(request.headers);
  forwardHeaders.delete('host');
  forwardHeaders.delete('cf-connecting-ip');
  forwardHeaders.delete('cf-ipcountry');
  forwardHeaders.delete('cf-ray');
  forwardHeaders.delete('cf-visitor');
  forwardHeaders.set('x-forwarded-host', url.host);
  forwardHeaders.set('x-forwarded-proto', url.protocol.replace(':', ''));

  const upstreamResponse = await fetch(upstreamUrl.toString(), {
    method: request.method,
    headers: forwardHeaders,
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    redirect: 'manual',
  });

  const responseHeaders = new Headers(upstreamResponse.headers);
  const location = responseHeaders.get('location');
  if (location) {
    responseHeaders.set('location', rewriteProxyLocation(location, url.origin));
  }

  // Rewrite any Set-Cookie headers targeting firebaseapp.com to host-only cookies on the custom domain
  if (typeof responseHeaders.getSetCookie === 'function') {
    const cookies = responseHeaders.getSetCookie();
    if (cookies.length > 0) {
      responseHeaders.delete('set-cookie');
      for (const cookie of cookies) {
        responseHeaders.append('set-cookie', stripUpstreamCookieDomain(cookie));
      }
    }
  } else {
    const singleCookie = responseHeaders.get('set-cookie');
    if (singleCookie) {
      responseHeaders.set('set-cookie', stripUpstreamCookieDomain(singleCookie));
    }
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (isFirebaseAuthProxyPath(url.pathname)) {
      return proxyToFirebaseAuth(request, url);
    }

    return env.ASSETS.fetch(request);
  },
};

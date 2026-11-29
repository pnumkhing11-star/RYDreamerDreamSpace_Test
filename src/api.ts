/**
 * Single place for API calls. The bearer token lives only in memory (never web storage),
 * so reloading the page asks for the passcode again.
 */
let token: string | null = null;
let onUnauthorized: () => void = () => {};

export function setApiToken(next: string | null) {
  token = next;
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

export async function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401 && !url.startsWith('/api/auth/')) onUnauthorized();
  return res;
}

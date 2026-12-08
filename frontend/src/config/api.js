const DEFAULT_PROD_API_BASE_URL =
  'https://coderefine-backend-api-hv9y.onrender.com/api';

const rawBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? DEFAULT_PROD_API_BASE_URL : '/api');

export const API_BASE_URL = rawBaseUrl.replace(/\/$/, '');

/**
 * Resolve relative `/api/...` asset URLs (e.g. uploaded avatars) against the
 * configured backend origin when frontend and backend are hosted separately.
 */
export function resolveAvatarUrl(avatarUrl) {
  if (!avatarUrl || typeof avatarUrl !== 'string') return avatarUrl || '';
  if (
    avatarUrl.startsWith('/api/') &&
    (API_BASE_URL.startsWith('http://') || API_BASE_URL.startsWith('https://'))
  ) {
    const backendOrigin = API_BASE_URL.replace(/\/api$/, '');
    return `${backendOrigin}${avatarUrl}`;
  }
  return avatarUrl;
}

export function getWebSocketUrl() {
  if (API_BASE_URL.startsWith('http://') || API_BASE_URL.startsWith('https://')) {
    const wsBase = API_BASE_URL.replace(/^http/, 'ws');
    return `${wsBase}/ws/online-users`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${API_BASE_URL}/ws/online-users`;
}

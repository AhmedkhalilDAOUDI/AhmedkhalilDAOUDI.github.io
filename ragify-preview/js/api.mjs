import { getLang, t } from './i18n.mjs';
import './i18n-workspace.mjs';

export class ApiError extends Error {
  constructor(status, message, retryAfter = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export function mapApiError(status, detail, retryAfter = null) {
  const details = {
    'Authentication required.': 'api.authenticationRequired',
    'Rate limit exceeded.': 'api.rateExceeded',
    'Invalid question length.': 'api.invalidQuestion',
    'Registration disabled.': 'api.registrationDisabled',
    'Invalid credentials.': 'api.invalidCredentials',
    'File exceeds the size limit.': 'api.fileSize',
    'Document not found.': 'api.documentMissing',
    'Entity not found.': 'api.entityMissing',
    'Username must be 3-64 letters, digits, dots, underscores, or hyphens.': 'api.usernameRules',
    'Password must be 8-128 characters.': 'api.passwordRules',
    'Username is unavailable.': 'api.usernameUnavailable',
  };
  const fallback = {
    401: t('api.expired'),
    403: t('api.forbidden'),
    409: t('api.modeUnavailable'),
    413: t('api.tooLarge'),
    429: t('api.rateLimit'),
  };
  const serverDetail = typeof detail === 'string' && detail.trim();
  const message = status >= 500 ? t('api.unavailable')
    : serverDetail ? (details[detail] ? t(details[detail]) : getLang() === 'fr' ? fallback[status] || t('api.failed') : detail)
      : fallback[status] || t('api.failed');
  return new ApiError(status, message, retryAfter);
}

export async function errorFromResponse(response) {
  const payload = await response.json().catch(() => ({}));
  return mapApiError(response.status, payload.detail, response.headers.get('Retry-After'));
}

export async function apiRequest(path, { token, method = 'GET', body, fetchImpl = fetch, raw = false } = {}) {
  if (!path.startsWith('/api/')) throw new TypeError('API paths must be same-origin /api/ URLs.');
  const headers = { Accept: raw ? 'text/event-stream' : 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetchImpl(path, {
    method,
    headers,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    cache: 'no-store',
  });
  if (!response.ok) {
    throw await errorFromResponse(response);
  }
  return raw ? response : response.json();
}

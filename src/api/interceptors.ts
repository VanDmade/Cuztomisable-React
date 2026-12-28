// api/interceptors.ts
import type { AxiosError, AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';

import { getConfig } from '../providers/ConfigProvider';
import { clientHeaders } from './headers';
import { noteServerDate } from './serverClock';

const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';

async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

// The login ran out and couldn't be renewed - the app signs them out (AuthProvider listens)
const sessionExpiredListeners = new Set<() => void>();

export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

// The renewal itself is turned away (the renew token's expired, revoked or unknown) - not just offline
class RenewalRefused extends Error {}

// How long renewing the login may take - it has no other timeout, and every request waits on it
const REFRESH_TIMEOUT_MS = 15_000;

/**
 * Swaps the renew token for a new login (POST refresh/token - the server's UserController::refreshToken), at the same
 * address as every other request. Null when it can't be reached (offline - try again later); throws RenewalRefused
 * when the server says no, so the saved tokens are cleared and they're signed out.
 */
export async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    throw new RenewalRefused('No refresh token');
  }
  const base = String(getConfig().baseUrl ?? '').replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${base}/refresh/token`, {
      method: 'POST',
      headers: { ...clientHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: refreshToken }),
      signal: controller.signal,
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 401 || res.status === 403 || res.status === 404 || res.status === 422) {
    throw new RenewalRefused(`Renewal refused (${res.status})`);
  }
  if (!res.ok) {
    return null;
  }

  const json = await res.json().catch(() => null);
  const newAccess = json?.access_token ?? null;
  const newRefresh = json?.refresh_token ?? null;
  if (newAccess) {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, newAccess);
  }
  if (newRefresh) {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, newRefresh);
  }
  return newAccess;
}

// Their login's gone for good - its tokens cleared, and the app told to sign them out
async function expireSession() {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY).catch(() => undefined);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY).catch(() => undefined);
  sessionExpiredListeners.forEach((listener) => listener());
}

/** ————— Small request-id helper (useful in logs) ————— */
function randomId(len = 8) {
  return Math.random().toString(36).slice(2, 2 + len);
}

/** ————— Idempotency keys ————— */
// Every write carries an Idempotency-Key - the same one on its retries (it's set once, on the request's own config), so
// a server using the idempotent middleware (backend Middleware\Idempotent) does it only once even when a reply was lost
const IDEMPOTENCY_HEADER = 'Idempotency-Key';
const WRITE_METHODS = ['post', 'put', 'patch', 'delete'];

function idempotencyKey(): string {
  // A random v4-style id - crypto.randomUUID isn't on every React Native engine
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function isWrite(config: AxiosRequestConfig | undefined): boolean {
  return WRITE_METHODS.includes(String(config?.method ?? 'get').toLowerCase());
}

/** ————— Transient retry policy ————— */
// Only what's safe to send again: a read, or a write carrying its Idempotency-Key
function safeToRetry(config: AxiosRequestConfig | undefined): boolean {
  return !isWrite(config) || !!(config?.headers as any)?.[IDEMPOTENCY_HEADER];
}

async function retryIfTransient(error: AxiosError, attempt: number, max = 2) {
  const status = error.response?.status;
  const isNetwork = !error.response && !!error.message;
  const is5xx = typeof status === 'number' && status >= 500 && status < 600;
  // Still being worked on (the idempotent middleware's 409) - worth one more look in a moment
  const inProgress = status === 409 && !!error.response?.headers?.['retry-after'];

  if ((isNetwork || is5xx || inProgress) && attempt < max && safeToRetry(error.config)) {
    const wait = 300 * Math.pow(2, attempt); // 300ms, 600ms
    await new Promise((r) => setTimeout(r, wait));
    return true;
  }
  return false;
}

/** ————— Single-flight 401 refresh queue ————— */
let isRefreshing = false;
let pendingQueue: Array<(token: string | null) => void> = [];

function enqueue(cb: (token: string | null) => void) {
  pendingQueue.push(cb);
}
function flushQueue(token: string | null) {
  pendingQueue.forEach((cb) => cb(token));
  pendingQueue = [];
}

/** ————— Error normalization ————— */
export type NormalizedError = {
  code: string; // 'NETWORK', 'UNAUTHORIZED', ...
  status?: number;
  message: string;
  details?: any;
};

function normalizeError(err: AxiosError): NormalizedError {
  if (!err.response) {
    return { code: 'NETWORK', message: err.message || 'Network error' };
  }
  const { status, data }: any = err.response;
  /*if (status === 401) return { code: 'UNAUTHORIZED', status, message: 'Unauthorized' };
  if (status === 403) return { code: 'FORBIDDEN', status, message: 'Forbidden' };
  if (status === 404) return { code: 'NOT_FOUND', status, message: 'Not found' };*/
  if (status === 422) {
    return {
      code: 'VALIDATION',
      status,
      // Turned down for a reason of its own, rather than by a field
      message: data?.errors ? 'Validation failed' : (data?.message ?? 'Validation failed'),
      details: data?.errors,
    };
  }
  return {
    code: 'HTTP_ERROR',
    status,
    message: data?.message ?? `HTTP ${status}`,
    details: data,
  };
}

/** ————— Public API ————— */
export function attachInterceptors(api: AxiosInstance) {
  api.interceptors.request.use(
    async (config: InternalAxiosRequestConfig) => {
      if (!config.headers) config.headers = {} as any;
      (config.headers as any)['X-REQUEST-ID'] = randomId();
      // The phone's own time - the server works out how far off its clock is (serverClock.ts)
      (config.headers as any)['X-Client-Time'] = new Date().toISOString();
      // A write's key - only the first time, so its retries send the same one
      if (isWrite(config) && !(config.headers as any)[IDEMPOTENCY_HEADER]) {
        (config.headers as any)[IDEMPOTENCY_HEADER] = idempotencyKey();
      }
      (config as any).__sentAt = Date.now();

      const token = await getAccessToken();
      if (token) {
        (config.headers as any).Authorization = `Bearer ${token}`;
      }

      (config as any).__attempt = ((config as any).__attempt ?? 0) as number;

      // no need to re-set X-App-Platform or User-Agent here,
      // api.ts already did that.

      return config;
    },
    (error) => Promise.reject(error),
  );

  api.interceptors.response.use(
    (response: AxiosResponse) => {
      noteServerDate(response.headers?.date, (response.config as any).__sentAt ?? Date.now(), Date.now());
      return response;
    },
    async (error: AxiosError) => {
      const original = error.config as AxiosRequestConfig & {
        __attempt?: number;
        __isRetry401?: boolean;
      };

      const attempt = (original?.__attempt ?? 0) + 1;
      (original as any).__attempt = attempt;

      if (await retryIfTransient(error, attempt)) {
        return api.request(original);
      }

      const status = error.response?.status;

      // Not the login and signup calls themselves - a 401 there is a wrong password, not an expired login
      const signingIn = /^\/?(login|register|refresh)(\/|$)/.test(String(original?.url ?? ''));
      if (status === 401 && !original?.__isRetry401 && !signingIn) {
        if (isRefreshing) {
          return new Promise((resolve) => {
            enqueue((newToken) => {
              if (newToken) {
                (original.headers ||= {});
                (original.headers as any).Authorization = `Bearer ${newToken}`;
              }
              (original as any).__isRetry401 = true;
              resolve(api.request(original));
            });
          });
        }

        isRefreshing = true;
        try {
          const newToken = await refreshAccessToken();
          flushQueue(newToken);
          if (newToken) {
            (original.headers ||= {});
            (original.headers as any).Authorization = `Bearer ${newToken}`;
            (original as any).__isRetry401 = true;
            return api.request(original);
          }
        } catch (refusal) {
          flushQueue(null);
          if (refusal instanceof RenewalRefused) {
            await expireSession();
          }
        } finally {
          isRefreshing = false;
        }
      }

      const norm = normalizeError(error);
      return Promise.reject(norm);
    },
  );
}
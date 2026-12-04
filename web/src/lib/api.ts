import type { User } from '../types/api';
import { useAuthStore } from './auth';
import { queryClient } from './query';

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    [key: string]: unknown;
  };
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; message: string }>;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Array<{ field?: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Array<{ field?: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiFetchOptions extends RequestInit {
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 30_000;

let refreshPromise: Promise<string | null> | null = null;

function friendlyHttpError(status: number): string {
  if (status === 413) {
    return 'Ukuran foto terlalu besar untuk dikirim. Coba kurangi jumlah atau ukuran foto.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return 'Server sedang sibuk atau dalam pemeliharaan. Coba lagi sebentar ya.';
  }
  if (status >= 500) {
    return 'Terjadi gangguan di server. Coba lagi beberapa saat lagi.';
  }
  return `Permintaan gagal diproses (${status}).`;
}

async function parseJsonSafely<T>(response: Response): Promise<ApiResponse<T> | null> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    return null;
  }
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        useAuthStore.getState().clearSession();
        queryClient.clear();
        return null;
      }
      const payload = await parseJsonSafely<{ accessToken: string; user: User }>(res);
      if (!payload || !payload.success) {
        useAuthStore.getState().clearSession();
        queryClient.clear();
        return null;
      }
      useAuthStore.getState().setSession(payload.data.accessToken, payload.data.user);
      return payload.data.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiFetchWithMeta<T>(
  path: string,
  init: ApiFetchOptions = {},
  retryOnUnauth = true,
): Promise<{ data: T; meta?: ApiSuccess<T>['meta'] }> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, signal: externalSignal, ...fetchInit } = init;
  const token = useAuthStore.getState().accessToken;
  const isFormData = fetchInit.body instanceof FormData;

  const headers = new Headers(fetchInit.headers);
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      ...fetchInit,
      credentials: 'include',
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw new ApiRequestError(
        408,
        'REQUEST_TIMEOUT',
        'Koneksi terlalu lambat (waktu habis). Periksa jaringanmu lalu coba lagi.',
      );
    }
    throw new ApiRequestError(
      0,
      'NETWORK_ERROR',
      'Tidak dapat terhubung ke server. Periksa koneksi internetmu.',
    );
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }

  if (response.status === 401 && retryOnUnauth && !path.startsWith('/auth/')) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      headers.set('Authorization', `Bearer ${newToken}`);
      return apiFetchWithMeta<T>(path, { ...init, headers }, false);
    }
  }

  const payload = await parseJsonSafely<T>(response);
  if (!payload) {
    throw new ApiRequestError(response.status, 'HTTP_ERROR', friendlyHttpError(response.status));
  }

  if (!payload.success) {
    throw new ApiRequestError(
      response.status,
      payload.error.code,
      payload.error.message,
      payload.error.details,
    );
  }

  return { data: payload.data, meta: payload.meta };
}

export async function apiFetch<T>(path: string, init: ApiFetchOptions = {}): Promise<T> {
  const res = await apiFetchWithMeta<T>(path, init);
  return res.data;
}

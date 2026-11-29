import type { User } from '../types/api';
import { useAuthStore } from './auth';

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

let refreshPromise: Promise<string | null> | null = null;

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        useAuthStore.getState().clearSession();
        return null;
      }
      const payload = (await res.json()) as ApiResponse<{ accessToken: string; user: User }>;
      if (!payload.success) {
        useAuthStore.getState().clearSession();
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
  init: RequestInit = {},
  retryOnUnauth = true,
): Promise<{ data: T; meta?: ApiSuccess<T>['meta'] }> {
  const token = useAuthStore.getState().accessToken;
  const isFormData = init.body instanceof FormData;

  const headers = new Headers(init.headers);
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  if (response.status === 401 && retryOnUnauth && !path.startsWith('/auth/')) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      headers.set('Authorization', `Bearer ${newToken}`);
      return apiFetchWithMeta<T>(path, { ...init, headers }, false);
    }
  }

  const payload = (await response.json()) as ApiResponse<T>;
  if (!payload.success) {
    throw new ApiRequestError(
      response.status,
      payload.error.code,
      payload.error.message || 'Terjadi kesalahan pada server',
      payload.error.details,
    );
  }

  return { data: payload.data, meta: payload.meta };
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const result = await apiFetchWithMeta<T>(path, init);
  return result.data;
}

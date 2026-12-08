import { getApiUrl } from '../config';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  ApiError,
  ApiErrorBody,
  getErrorMessage,
  isNetworkError
} from './errors';

type Options = RequestInit & { raw?: boolean; headers?: HeadersInit };

async function parseJsonResponse(response: Response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(
      `Expected JSON but received: ${text.slice(0, 80).replace(/\s+/g, ' ')}`,
      { status: response.status }
    );
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function clearTokens(): Promise<void> {
  await AsyncStorage.removeItem('accessToken');
  await AsyncStorage.removeItem('refreshToken');
}

async function performRefresh(): Promise<boolean> {
  const refreshToken = await AsyncStorage.getItem('refreshToken');
  if (!refreshToken) {
    return false;
  }
  try {
    const currentApiUrl = await getApiUrl();
    const response = await fetch(currentApiUrl + 'auth/refresh', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refreshToken })
    });
    if (!response.ok) {
      await clearTokens();
      return false;
    }
    const data = await response.json();
    if (!data?.accessToken) {
      await clearTokens();
      return false;
    }
    await AsyncStorage.setItem('accessToken', data.accessToken);
    if (data.refreshToken) {
      await AsyncStorage.setItem('refreshToken', data.refreshToken);
    }
    return true;
  } catch {
    await clearTokens();
    return false;
  }
}

export function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

function isRefreshRequest(url: string): boolean {
  return url.replace(/\/+$/, '').endsWith('/auth/refresh');
}

let onConflictError: (() => void) | null = null;
let onSessionExpired: (() => void) | null = null;

/**
 * Registers a callback invoked when a request is rejected with 401 and the
 * session cannot be recovered with the refresh token (e.g. the session was
 * revoked from another device). The auth context uses it to sign the user out
 * locally so they are sent back to the login screen.
 */
export function setSessionExpiredHandler(handler: () => void): () => void {
  onSessionExpired = handler;
  return () => {
    onSessionExpired = null;
  };
}

export function setConflictErrorHandler(handler: () => void): () => void {
  onConflictError = handler;
  return () => {
    onConflictError = null;
  };
}

async function doFetch<T>(
  url: string,
  options: Options,
  retried: boolean
): Promise<T> {
  const hadSession = !!(await AsyncStorage.getItem('accessToken'));
  let response: Response;
  try {
    response = await fetch(url, {
      headers: await authHeader(false),
      ...options
    });
  } catch (error) {
    throw new ApiError(
      error instanceof Error ? error.message : 'Network request failed',
      { isNetworkError: true, cause: error }
    );
  }
  if (!response.ok) {
    if (response.status === 401 && !retried && !isRefreshRequest(url)) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return doFetch<T>(url, options, true);
      }
    }
    if (
      response.status === 401 &&
      hadSession &&
      !isRefreshRequest(url) &&
      onSessionExpired
    ) {
      onSessionExpired();
    }
    if (response.status === 409) {
      if (onConflictError) onConflictError();
      throw new ApiError('conflict_error', { status: 409 });
    }
    let body: ApiErrorBody | null = null;
    try {
      body = (await parseJsonResponse(response)) as ApiErrorBody | null;
    } catch {
      body = null;
    }
    // Some error responses (e.g. 401s emitted by the JWT filter) have no JSON
    // body. Never surface a bare "null" to the user.
    throw new ApiError(body?.message || response.statusText || '', {
      status: response.status,
      body: body ?? undefined
    });
  }
  if (options?.raw) return response as unknown as Promise<T>;
  return parseJsonResponse(response) as Promise<T>;
}

async function api<T>(url: string, options: Options): Promise<T> {
  return doFetch<T>(url, options, false);
}

async function get<T>(url: string, options?: Options) {
  const currentApiUrl = await getApiUrl();
  return api<T>(currentApiUrl + url, options);
}

async function post<T>(
  url: string,
  data: object | any,
  options?: Options,
  withoutCompany?: boolean,
  isNotJson?: boolean
) {
  const companyId = await AsyncStorage.getItem('companyId');
  const currentApiUrl = await getApiUrl();
  return api<T>(currentApiUrl + url, {
    ...options,
    method: 'POST',
    body: isNotJson
      ? data
      : JSON.stringify(
          withoutCompany ? data : { ...data, company: { id: companyId } }
        )
  });
}

async function patch<T>(
  url: string,
  data: object,
  options?: Options,
  withoutCompany?: boolean
) {
  const companyId = await AsyncStorage.getItem('companyId');
  const currentApiUrl = await getApiUrl();
  return api<T>(currentApiUrl + url, {
    ...options,
    method: 'PATCH',
    body: JSON.stringify(
      withoutCompany ? data : { ...data, company: { id: companyId } }
    )
  });
}

async function deletes<T>(url, options?: Options) {
  const currentApiUrl = await getApiUrl();
  return api<T>(currentApiUrl + url, { ...options, method: 'DELETE' });
}

export async function authHeader(publicRoute: boolean) {
  // return authorization header with jwt token
  let accessToken = await AsyncStorage.getItem('accessToken');
  const commonHeaders = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Platform': Platform.OS
  };
  if (!publicRoute && accessToken) {
    return {
      Authorization: 'Bearer ' + accessToken,
      ...commonHeaders
    };
  } else {
    return commonHeaders;
  }
}
export { getErrorMessage } from './errors';

export { isNetworkError } from './errors';

export default { get, patch, post, deletes, getErrorMessage, isNetworkError };

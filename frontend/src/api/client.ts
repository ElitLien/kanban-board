import { ApiError, SessionExpiredError, toApiError } from "./errors";
import { clearSession, refreshStore, tokenStore } from "./tokenStore";

const BASE = import.meta.env.VITE_API_URL;
if (!BASE) throw new Error("VITE_API_URL is not set in .env");

let refreshPromise: Promise<string> | null = null;

export function refreshAccessToken(): Promise<string> {
  refreshPromise ??= (async () => {
    try {
      const token = refreshStore.get();
      if (!token) throw new SessionExpiredError();

      const res = await fetch(`${BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: token }),
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) throw new SessionExpiredError();
        throw await toApiError(res);
      }

      const data = (await res.json()) as { accessToken: string; refreshToken: string };

      tokenStore.set(data.accessToken);
      refreshStore.set(data.refreshToken);
      return data.accessToken;
    } catch (error) {
      if (error instanceof SessionExpiredError) clearSession();
      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  retried = false,
): Promise<T> {
  const token = tokenStore.get();

  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  const isAuthEntry = path.startsWith("/auth/login");

  if (res.status === 401 && !retried && !isAuthEntry) {
    await refreshAccessToken();
    return apiFetch<T>(path, init, true);
  }

  if (!res.ok) {
    if (res.status === 401 && !isAuthEntry) throw new SessionExpiredError();
    throw await toApiError(res);
  }

  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) }),
  patch: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: <T = void>(path: string) => apiFetch<T>(path, { method: "DELETE" }),
};

export { ApiError, SessionExpiredError };

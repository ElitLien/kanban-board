import { useSyncExternalStore } from "react";

export type AuthStatus = "unknown" | "authenticated" | "anonymous";

let accessToken: string | null = null;
let status: AuthStatus = "unknown";

const listeners = new Set<() => void>();

const emit = () => listeners.forEach((notify) => notify());

export const tokenStore = {
  get: () => accessToken,

  set(token: string | null) {
    accessToken = token;
    status = token ? "authenticated" : "anonymous";
    emit();
  },

  getStatus: () => status,

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export const useAccessToken = () =>
  useSyncExternalStore(tokenStore.subscribe, tokenStore.get);

export const useAuthStatus = () =>
  useSyncExternalStore(tokenStore.subscribe, tokenStore.getStatus);

const REFRESH_KEY = "refreshToken";

export const refreshStore = {
  get: () => localStorage.getItem(REFRESH_KEY) || null,
  set(token: string | null) {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  },
};

export function clearSession(): void {
  tokenStore.set(null);
  refreshStore.set(null);
}

import { refreshAccessToken } from "./client";
import { refreshStore, tokenStore } from "./tokenStore";

let restorePromise: Promise<void> | null = null;

export function restoreSession(): Promise<void> {
  restorePromise ??= (async () => {
    if (!refreshStore.get()) {
      tokenStore.set(null);
      return;
    }

    try {
      await refreshAccessToken();
    } catch {
      tokenStore.set(null);
    } finally {
      restorePromise = null;
    }
  })();

  return restorePromise;
}

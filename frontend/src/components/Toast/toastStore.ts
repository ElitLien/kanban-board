import { useSyncExternalStore } from "react";

export type ToastType = "success" | "error" | "info";

export interface Toast {
  id: number;
  type: ToastType;
  title: string;
  message?: string;
}

let toasts: Toast[] = [];
let nextId = 1;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((notify) => notify());

const DEFAULT_DURATION = 5000;

function push(type: ToastType, title: string, message?: string, duration = DEFAULT_DURATION): number {
  const id = nextId++;

  toasts = [...toasts, { id, type, title, message }];
  emit();

  if (duration > 0) {
    setTimeout(() => dismiss(id), duration);
  }
  return id;
}

export function dismiss(id: number): void {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export const toast = {
  success: (title: string, message?: string) => push("success", title, message),
  error: (title: string, message?: string) => push("error", title, message),
  info: (title: string, message?: string) => push("info", title, message),
};

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => toasts;

export function useToasts(): Toast[] {
  return useSyncExternalStore(subscribe, getSnapshot);
}

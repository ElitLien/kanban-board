import { createPortal } from "react-dom";
import { dismiss, useToasts } from "./toastStore";
import type { ToastType } from "./toastStore";
import "./style.scss";

const ICONS: Record<ToastType, string> = {
  success: "✓",
  error: "✕",
  info: "i",
};

function ToastContainer() {
  const toasts = useToasts();

  if (toasts.length === 0) return null;

  return createPortal(
    <div className="toasts" role="region" aria-label="Notifications">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.type}`} role="alert">
          <span className="toast__bar" />
          <span className="toast__icon" aria-hidden="true">
            {ICONS[t.type]}
          </span>

          <div className="toast__body">
            <div className="toast__title">{t.title}</div>
            {t.message && <div className="toast__message">{t.message}</div>}
          </div>

          <button
            type="button"
            className="toast__close"
            aria-label="Close notification"
            onClick={() => dismiss(t.id)}
          >
            ✕
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export default ToastContainer;

import React from 'react';
import { useAppStore } from '../context/AppStore';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useAppStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-16 left-0 right-0 z-50 max-w-md mx-auto px-page-margin flex flex-col gap-gutter-xs pointer-events-none"
    >
      {toasts.map((toast) => {
        const tone =
          toast.type === 'success'
            ? 'bg-success-container text-on-success-container border-success/40'
            : toast.type === 'warning'
            ? 'bg-warning-container text-on-warning-container border-warning/40'
            : toast.type === 'error'
            ? 'bg-error-container text-on-error-container border-error/40'
            : 'bg-surface-container-high text-on-surface border-neutral-30';

        const icon =
          toast.type === 'success'
            ? 'check_circle'
            : toast.type === 'warning'
            ? 'warning'
            : toast.type === 'error'
            ? 'error'
            : 'info';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-md border shadow-lg ${tone}`}
          >
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                {icon}
              </span>
              <span className="font-label text-label-md">{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="shrink-0 opacity-80 hover:opacity-100"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
};

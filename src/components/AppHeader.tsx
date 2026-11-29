import React from 'react';
import { useAppStore } from '../context/AppStore';

const ROLE_LABEL: Record<string, string> = {
  admin: 'Admin',
  penginput: 'Penginput',
  atasan: 'Atasan',
};

export const AppHeader: React.FC = () => {
  const {
    currentUser,
    session,
    route,
    setRoute,
    ocrActiveCount,
    isLiveBackend,
    isSyncing,
    refreshFromBackend,
    logout,
    resetDemoData,
  } = useAppStore();

  if (!currentUser) return null;

  return (
    <header className="sticky top-0 z-30 bg-surface-container-lowest border-b border-neutral-20 px-page-margin py-gutter-md">
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div className="h-9 rounded-DEFAULT bg-black border border-neutral-20 overflow-hidden flex items-center justify-center shrink-0">
            <img
              src="./logo.jpg"
              alt="Juara Sepatu"
              className="h-full w-auto object-contain"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-headline text-title-md text-on-surface leading-tight truncate">
              Juara Jualan
            </span>
            <span className="font-label text-label-sm text-neutral-70 truncate">
              Sesi #{session.number} · {currentUser.name} ({ROLE_LABEL[currentUser.role]})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <div
            className="flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-surface-container border border-neutral-20"
            title={ocrActiveCount > 0 ? 'OCR sedang membaca bukti di latar belakang' : 'OCR browser siap'}
          >
            <span
              role="status"
              aria-label={ocrActiveCount > 0 ? 'OCR berjalan' : 'OCR aktif'}
              className={`inline-block w-2 h-2 rounded-full ${
                ocrActiveCount > 0 ? 'bg-warning animate-pulse' : 'bg-success'
              }`}
            />
            <span className="font-label text-label-sm text-on-surface">
              {ocrActiveCount > 0 ? `OCR (${ocrActiveCount})` : 'OCR Siap'}
            </span>
          </div>

          {isLiveBackend ? (
            <button
              type="button"
              onClick={() => void refreshFromBackend()}
              disabled={isSyncing}
              title="Muat ulang dari Google Sheets"
              aria-label="Muat ulang dari Google Sheets"
              className="inline-flex items-center justify-center w-8 h-8 rounded-DEFAULT bg-surface-container text-primary hover:bg-surface-container-high border border-neutral-20 transition-colors duration-state-change disabled:opacity-50"
            >
              <span
                className={`material-symbols-outlined text-body-lg ${
                  isSyncing ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              >
                sync
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={resetDemoData}
              title="Reset data demo"
              aria-label="Reset data demo"
              className="inline-flex items-center justify-center w-8 h-8 rounded-DEFAULT bg-surface-container text-neutral-70 hover:text-on-surface hover:bg-surface-container-high border border-neutral-20 transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                restart_alt
              </span>
            </button>
          )}

          {currentUser.role === 'admin' && (
            <button
              type="button"
              onClick={() => setRoute(route === 'admin' ? 'input' : 'admin')}
              title="Kelola Pengguna (Admin)"
              aria-label="Kelola Pengguna (Admin)"
              className={`inline-flex items-center justify-center w-8 h-8 rounded-DEFAULT border transition-colors duration-state-change ${
                route === 'admin'
                  ? 'bg-primary-container text-on-primary-container border-primary-container'
                  : 'bg-surface-container text-neutral-70 hover:text-on-surface hover:bg-surface-container-high border-neutral-20'
              }`}
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                manage_accounts
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={logout}
            title="Keluar akun"
            aria-label="Keluar akun"
            className="inline-flex items-center justify-center w-8 h-8 rounded-DEFAULT bg-surface-container text-neutral-70 hover:text-error hover:bg-surface-container-high border border-neutral-20 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              logout
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};

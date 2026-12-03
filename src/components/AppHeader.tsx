import React from 'react';
import { useAppStore } from '../context/AppStore';
import { formatIndonesianDate } from '../utils/format';

const ROLE_LABEL: Record<string, string> = {
  admin: 'Admin',
  penginput: 'Penginput',
  atasan: 'Atasan',
};

export const AppHeader: React.FC = () => {
  const {
    currentUser,
    session,
    sessions,
    viewSessionId,
    selectViewSession,
    route,
    setRoute,
    ocrActiveCount,
    isLiveBackend,
    isSyncing,
    isOnline,
    offlineQueueCount,
    syncOfflineQueue,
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
          {isLiveBackend && (!isOnline || offlineQueueCount > 0) && (
            <button
              type="button"
              onClick={() => {
                if (isOnline && offlineQueueCount > 0) {
                  void syncOfflineQueue();
                }
              }}
              disabled={!isOnline || isSyncing}
              title={
                !isOnline
                  ? `Offline${offlineQueueCount > 0 ? ` · ${offlineQueueCount} transaksi menunggu sinyal` : ''}`
                  : `${offlineQueueCount} transaksi di antrean offline — klik untuk kirim sekarang`
              }
              className={`flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full border transition-colors ${
                !isOnline
                  ? 'bg-error/10 border-error/40 text-error'
                  : 'bg-warning/15 border-warning/40 text-warning hover:bg-warning/25'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                {!isOnline ? 'cloud_off' : 'cloud_upload'}
              </span>
              <span className="font-label text-label-sm">
                {!isOnline
                  ? offlineQueueCount > 0
                    ? `Offline (${offlineQueueCount})`
                    : 'Offline'
                  : `Antre (${offlineQueueCount})`}
              </span>
            </button>
          )}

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
              onClick={() => {
                if (offlineQueueCount > 0) {
                  void syncOfflineQueue();
                }
                void refreshFromBackend();
              }}
              disabled={isSyncing || !isOnline}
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

      {route !== 'input' && route !== 'admin' && route !== 'tutup-penjualan' && (
        <div className="flex items-center justify-between gap-gutter-sm mt-gutter-sm pt-gutter-sm border-t border-neutral-20">
          <label
            htmlFor="session-view-select"
            className="flex items-center gap-gutter-xs font-label text-label-sm text-neutral-70 shrink-0"
          >
            <span className="material-symbols-outlined text-body-md text-primary" aria-hidden="true">
              history
            </span>
            <span>Tampilkan:</span>
          </label>
          <select
            id="session-view-select"
            value={viewSessionId}
            disabled={isSyncing}
            onChange={(e) => void selectViewSession(e.target.value)}
            className="flex-1 min-w-0 px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container border border-neutral-20 text-on-surface font-label text-label-sm focus:border-primary-container focus:outline-none disabled:opacity-60"
          >
            <option value="ALL">Semua Sesi Tersimpan (Gabungan)</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                Sesi #{s.number} · {s.status}
                {s.openedAt ? ` (${formatIndonesianDate(s.openedAt)})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
    </header>
  );
};

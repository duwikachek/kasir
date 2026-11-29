import React, { useState } from 'react';
import { Badge } from '../components/Badge';
import { useAppStore } from '../context/AppStore';
import { formatRupiah, formatTimeWIB } from '../utils/format';

export const TutupPenjualanScreen: React.FC = () => {
  const {
    currentUser,
    session,
    summary,
    setRoute,
    closeSessionAndSaveReport,
    openNewSession,
    pushToast,
  } = useAppStore();

  const [copied, setCopied] = useState(false);
  const [openingNew, setOpeningNew] = useState(false);

  const pendingOrProcessing = summary.pendingCheckCount + summary.processingCount;
  const canClose = pendingOrProcessing === 0 && currentUser?.role === 'admin';
  const isClosed = session.status === 'Ditutup';
  const latestVersion = session.reportVersions[session.reportVersions.length - 1];
  const shareUrl =
    latestVersion?.shareUrl ??
    `${typeof window !== 'undefined' ? window.location.origin + window.location.pathname : 'https://duwikachek.github.io/kasir/'}?sesi=${session.number}`;

  const handleCopy = () => {
    void navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    pushToast('info', 'Link laporan atasan disalin ke clipboard.');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleClose = async () => {
    const res = await closeSessionAndSaveReport();
    if (!res.ok) {
      pushToast('error', res.error ?? 'Gagal menutup sesi.');
    }
  };

  const handleOpenNew = async () => {
    setOpeningNew(true);
    const res = await openNewSession();
    setOpeningNew(false);
    if (!res.ok) {
      pushToast('error', res.error ?? 'Gagal membuka sesi baru.');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Contextual Top Bar */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setRoute('laporan')}
            aria-label="Kembali ke Laporan"
            className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-surface-container-high text-on-surface hover:bg-surface-container-highest transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <div className="flex flex-col">
            <h1 className="font-headline text-title-lg text-on-surface leading-tight">
              Tutup penjualan
            </h1>
            <span className="font-label text-label-sm text-neutral-70">
              Sesi #{session.number} · {currentUser?.name}
            </span>
          </div>
        </div>
        <Badge
          variant={
            session.status === 'Ditutup'
              ? 'success'
              : canClose
              ? 'success'
              : 'warning'
          }
        >
          {session.status === 'Ditutup'
            ? 'Sudah ditutup'
            : canClose
            ? 'Siap ditutup'
            : 'Belum siap'}
        </Badge>
      </div>

      {/* 1. Pemeriksaan Akhir */}
      <section
        aria-labelledby="section-pemeriksaan"
        className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 id="section-pemeriksaan" className="font-headline text-title-lg text-on-surface">
            Pemeriksaan akhir
          </h2>
          <span className="font-mono text-mono-sm text-neutral-70 tabular-nums">
            Dibuka {formatTimeWIB(session.openedAt)}
          </span>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          {/* Syarat Wajib */}
          <div className="flex items-center justify-between gap-gutter-sm p-gutter-md rounded-DEFAULT bg-surface-container-lowest border border-neutral-20">
            <div className="flex items-center gap-gutter-sm">
              <span
                className={`material-symbols-outlined text-title-lg ${
                  pendingOrProcessing === 0 ? 'text-success' : 'text-error'
                }`}
                aria-hidden="true"
              >
                {pendingOrProcessing === 0 ? 'check_circle' : 'error'}
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-md text-on-surface">
                  Diproses &amp; perlu dicek
                </span>
                <span
                  className={`font-label text-label-sm ${
                    pendingOrProcessing === 0 ? 'text-neutral-70' : 'text-error'
                  }`}
                >
                  {pendingOrProcessing === 0
                    ? 'Syarat wajib tutup sesi terpenuhi'
                    : 'Selesaikan antrean Perlu dicek sebelum menutup sesi'}
                </span>
              </div>
            </div>
            <span
              className={`font-mono text-mono-md tabular-nums ${
                pendingOrProcessing === 0 ? 'text-success' : 'text-error'
              }`}
            >
              {pendingOrProcessing}
            </span>
          </div>

          {/* Peringatan 1: Dana belum dicek */}
          <div className="flex items-center justify-between gap-gutter-sm p-gutter-md rounded-DEFAULT bg-surface-container-lowest border border-neutral-20">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-warning text-title-lg" aria-hidden="true">
                warning
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-md text-on-surface">
                  Dana belum dicek mutasi
                </span>
                <span className="font-label text-label-sm text-warning">
                  Tetap tercatat sebagai peringatan di laporan
                </span>
              </div>
            </div>
            <span className="font-mono text-mono-md text-warning tabular-nums">
              {summary.uncheckedFundsCount}
            </span>
          </div>

          {/* Peringatan 2: Ongkir menyusul */}
          <div className="flex items-center justify-between gap-gutter-sm p-gutter-md rounded-DEFAULT bg-surface-container-lowest border border-neutral-20">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-warning text-title-lg" aria-hidden="true">
                local_shipping
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-md text-on-surface">
                  Ongkir menyusul
                </span>
                <span className="font-label text-label-sm text-neutral-70">
                  Bukti susulan membuat versi laporan baru
                </span>
              </div>
            </div>
            <span className="font-mono text-mono-md text-warning tabular-nums">
              {summary.pendingShippingCount}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Rekap Tersimpan */}
      <section
        aria-labelledby="section-rekap-akhir"
        className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 id="section-rekap-akhir" className="font-title text-title-md text-on-surface">
            Rekap tersimpan
          </h2>
          <Badge variant="warning">
            Versi {latestVersion?.versionNumber ?? 'v1.0'}
          </Badge>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm py-gutter-xs border-b border-neutral-20">
            <span className="font-body text-body-md text-neutral-70">
              Penjualan sepatu ({summary.totalPairs} pasang)
            </span>
            <span className="font-mono text-mono-md text-on-surface tabular-nums">
              {formatRupiah(summary.shoeSales)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm py-gutter-xs border-b border-neutral-20">
            <span className="font-body text-body-md text-neutral-70">
              Harga rata-rata per pasang
            </span>
            <span className="font-mono text-mono-md text-on-surface tabular-nums">
              {summary.averagePricePerPair !== null
                ? formatRupiah(summary.averagePricePerPair)
                : '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm py-gutter-xs border-b border-neutral-20">
            <span className="font-body text-body-md text-neutral-70">
              Total ongkir (termasuk + terpisah)
            </span>
            <span className="font-mono text-mono-md text-on-surface tabular-nums">
              {formatRupiah(summary.totalShipping)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm py-gutter-xs border-b border-neutral-20">
            <span className="font-body text-body-md text-neutral-70">
              Potongan harga (terpisah)
            </span>
            <span className="font-mono text-mono-md text-on-surface tabular-nums">
              {formatRupiah(summary.totalDiscount)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
            <span className="font-title text-title-md text-on-surface">Total diterima</span>
            <span className="font-mono text-mono-lg text-primary tabular-nums">
              {formatRupiah(summary.totalReceived)}
            </span>
          </div>
        </div>
      </section>

      {/* 3. Link Laporan Khusus Atasan */}
      <section
        aria-labelledby="section-link-atasan"
        className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-primary-container"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 id="section-link-atasan" className="font-title text-title-md text-on-surface">
            Link untuk atasan
          </h2>
          <span className="material-symbols-outlined text-primary-container text-title-lg" aria-hidden="true">
            lock
          </span>
        </div>

        <div className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-neutral-20">
          <span className="font-mono text-mono-sm text-on-surface truncate">{shareUrl}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT bg-surface-container-high text-on-surface border border-neutral-20 font-label text-label-sm hover:bg-surface-container-highest transition-colors duration-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              content_copy
            </span>
            <span>{copied ? 'Tersalin' : 'Salin'}</span>
          </button>
        </div>

        <p className="font-label text-label-sm text-neutral-70">
          Atasan membuka link dengan login akun sendiri dan hanya bisa melihat laporan, bukti transfer, serta foto sepatu tanpa mengubah data.
        </p>
      </section>

      {/* 4. Primary CTA: Tutup Sesi / Buka Sesi Baru */}
      <div className="flex flex-col gap-gutter-sm">
        {isClosed ? (
          /* Sesi sudah ditutup → tampilkan pilihan */
          <>
            <button
              type="button"
              disabled={openingNew || currentUser?.role !== 'admin'}
              onClick={handleOpenNew}
              className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-lg rounded-md font-label text-label-lg transition-all duration-state-change ${
                currentUser?.role === 'admin' && !openingNew
                  ? 'bg-primary text-on-primary hover:opacity-90 active:scale-95'
                  : 'bg-surface-container-high text-neutral-50 cursor-not-allowed'
              }`}
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {openingNew ? 'hourglass_top' : 'add_circle'}
              </span>
              <span>{openingNew ? 'Membuka sesi baru…' : `Buka Sesi Baru (#${session.number + 1})`}</span>
            </button>

            <button
              type="button"
              disabled={!canClose}
              onClick={handleClose}
              className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md font-label text-label-md border transition-all duration-state-change ${
                canClose
                  ? 'border-primary-container text-primary hover:bg-surface-container active:scale-95'
                  : 'border-neutral-20 text-neutral-50 cursor-not-allowed'
              }`}
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                save
              </span>
              <span>Simpan Versi Laporan Baru</span>
            </button>
          </>
        ) : (
          /* Sesi masih aktif → tombol tutup */
          <button
            type="button"
            disabled={!canClose}
            onClick={handleClose}
            className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-lg rounded-md font-label text-label-lg transition-all duration-state-change ${
              canClose
                ? 'bg-primary-container text-on-primary-container hover:bg-primary active:scale-95'
                : 'bg-surface-container-high text-neutral-50 cursor-not-allowed'
            }`}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              task_alt
            </span>
            <span>{`Tutup Sesi #${session.number} & Simpan Rekap`}</span>
          </button>
        )}

        <p className="font-label text-label-sm text-neutral-70 text-center">
          {isClosed
            ? 'Sesi sudah ditutup. Buka sesi baru untuk mencatat penjualan berikutnya.'
            : 'Koreksi setelah penutupan akan menyimpan versi laporan baru; versi lama tetap tersimpan.'}
        </p>
      </div>
    </div>
  );
};

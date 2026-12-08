import React, { useMemo, useState } from 'react';
import { AppImage } from '../components/AppImage';
import { Badge } from '../components/Badge';
import { useAppStore } from '../context/AppStore';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { Transaction } from '../types/sales';
import {
  formatDateTimeWIB,
  formatIndonesianDate,
  formatRupiah,
  formatSessionLabel,
  formatShortRupiah,
} from '../utils/format';

export const LaporanScreen: React.FC = () => {
  const { currentUser, session, sessions, transactions, totalExpenses, stockSummary, summary, setRoute, pushToast } = useAppStore();
  const [selectedDate, setSelectedDate] = useState<'semua' | string>('semua');
  const [previewTrx, setPreviewTrx] = useState<Transaction | null>(null);

  useModalBackHandler(Boolean(previewTrx), () => setPreviewTrx(null));

  const readyTransactions = useMemo(
    () =>
      transactions.filter((t) => {
        if (t.dataStatus !== 'Siap') return false;
        if (selectedDate !== 'semua') {
          return t.createdAt.slice(0, 10) === selectedDate;
        }
        return true;
      }),
    [selectedDate, transactions]
  );

  const latestVersion = session.reportVersions[session.reportVersions.length - 1];
  const isAdmin = currentUser?.role === 'admin';
  const isAtasan = currentUser?.role === 'atasan';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title & Date Filter */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <h1 className="font-headline text-headline-lg text-on-surface">Laporan</h1>
        <button
          type="button"
          onClick={() =>
            setSelectedDate((d) => (d === 'semua' ? '2026-11-29' : 'semua'))
          }
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT bg-surface-container-high text-on-surface border border-neutral-20 font-label text-label-sm hover:bg-surface-container-highest transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            calendar_today
          </span>
          <span>
            {selectedDate === 'semua'
              ? formatIndonesianDate(session.openedAt)
              : '29 Nov 2026'}
          </span>
        </button>
      </div>

      {isAtasan && (
        <div className="flex items-center gap-gutter-sm p-gutter-md rounded-md bg-surface-container border border-neutral-20">
          <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
            visibility
          </span>
          <span className="font-label text-label-sm text-neutral-80">
            Mode Atasan (Hanya lihat) · Semua bukti transfer &amp; foto sepatu tersedia di daftar bawah.
          </span>
        </div>
      )}

      {/* Hero Metric: Penjualan Sepatu & Rata-rata */}
      <article className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-primary-container">
        <header className="flex items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-md text-primary">
            Penjualan sepatu (Status Siap)
          </span>
          <span className="material-symbols-outlined text-primary-container text-title-lg" aria-hidden="true">
            payments
          </span>
        </header>
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <p className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
            {formatRupiah(summary.shoeSales)}
          </p>
          <span className="font-mono text-mono-sm text-success tabular-nums">
            {summary.totalPairs} pasang
          </span>
        </div>
        <div className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-neutral-20">
          <span className="font-label text-label-sm text-neutral-70">
            Harga rata-rata per pasang
          </span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">
            {summary.averagePricePerPair !== null
              ? formatRupiah(summary.averagePricePerPair)
              : '—'}
          </span>
        </div>
      </article>

      {/* 2x2 Summary Grid (PRD Formulas) */}
      <section aria-label="Ringkasan perhitungan" className="grid grid-cols-2 gap-gutter-md">
        <article className="h-full flex flex-col justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20">
          <span className="font-label text-label-sm text-neutral-70">Total diterima</span>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {formatRupiah(summary.totalReceived)}
            </span>
            <span className="font-label text-label-sm text-neutral-70">Bukti + ongkir</span>
          </div>
        </article>

        <article className="h-full flex flex-col justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20">
          <span className="font-label text-label-sm text-neutral-70">Total ongkir</span>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {formatRupiah(summary.totalShipping)}
            </span>
            <span className="font-label text-label-sm text-neutral-70">
              Termasuk + terpisah
            </span>
          </div>
        </article>

        <article className="h-full flex flex-col justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20">
          <span className="font-label text-label-sm text-neutral-70">Potongan harga</span>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {formatRupiah(summary.totalDiscount)}
            </span>
            <span className="font-label text-label-sm text-neutral-70">Tercatat terpisah</span>
          </div>
        </article>

        <article className="h-full flex flex-col justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20">
          <span className="font-label text-label-sm text-neutral-70">Transaksi Siap</span>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {summary.readyTransactionCount}
            </span>
            <span
              className={`font-label text-label-sm ${
                summary.pendingCheckCount > 0 ? 'text-warning' : 'text-success'
              }`}
            >
              {summary.pendingCheckCount > 0
                ? `${summary.pendingCheckCount} masih perlu dicek`
                : 'Semua terverifikasi'}
            </span>
          </div>
        </article>
      </section>

      {summary.pendingDpCount > 0 && (
        <article className="flex items-center justify-between gap-gutter-md p-gutter-md rounded-md bg-warning/10 border border-warning/30">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-warning">
              Piutang DP (Belum Lunas)
            </span>
            <span className="font-label text-label-sm text-neutral-70">
              {summary.pendingDpCount} transaksi menunggu pelunasan
            </span>
          </div>
          <span className="font-mono text-mono-lg text-warning font-semibold tabular-nums">
            {formatRupiah(summary.totalPendingDpBalance)}
          </span>
        </article>
      )}

      {(isAdmin || isAtasan) && (
        <section
          aria-label="Ringkasan pengeluaran dan laba bersih"
          className="grid grid-cols-2 gap-gutter-md"
        >
          <article className="flex flex-col justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-error/40">
            <span className="font-label text-label-sm text-error">Total pengeluaran</span>
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-mono text-mono-lg text-on-surface tabular-nums">
                {formatRupiah(totalExpenses)}
              </span>
              <button
                type="button"
                onClick={() => setRoute('pengeluaran')}
                className="font-label text-label-sm text-primary hover:underline"
              >
                Kelola
              </button>
            </div>
          </article>
          <article className="flex flex-col justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-primary-container">
            <span className="font-label text-label-sm text-primary">Laba bersih toko</span>
            <span
              className={`font-mono text-mono-lg tabular-nums ${
                summary.shoeSales - totalExpenses >= 0 ? 'text-success' : 'text-error'
              }`}
            >
              {formatRupiah(summary.shoeSales - totalExpenses)}
            </span>
          </article>
        </section>
      )}

      {(isAdmin || isAtasan) && (
        <article className="flex items-center justify-between gap-gutter-md p-gutter-md rounded-md bg-surface-container-low border border-neutral-20">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">
              Sisa Stok Barang Global
            </span>
            <span className="font-label text-label-sm text-neutral-70">
              Masuk {stockSummary.totalIn} psg · Terjual {stockSummary.totalSoldGlobal} psg (semua sesi)
            </span>
          </div>
          <div className="flex items-center gap-gutter-sm shrink-0">
            <span
              className={`font-mono text-mono-lg font-semibold tabular-nums ${
                stockSummary.remainingStock <= 10 ? 'text-warning' : 'text-success'
              }`}
            >
              {stockSummary.remainingStock} psg
            </span>
            <button
              type="button"
              onClick={() => setRoute('stok')}
              className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-sm hover:bg-primary"
            >
              Kelola Stok
            </button>
          </div>
        </article>
      )}

      {/* Per-Operator Breakdown */}
      <section
        aria-labelledby="section-penginput"
        className="flex flex-col gap-gutter-sm p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
      >
        <h2 id="section-penginput" className="font-title text-title-md text-on-surface">
          Rekap per penginput
        </h2>
        <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
          {summary.operatorBreakdown.length === 0 ? (
            <span className="font-body text-body-md text-neutral-70">
              Belum ada transaksi Siap.
            </span>
          ) : (
            summary.operatorBreakdown.map((op, idx) => (
              <div
                key={op.operatorId}
                className={`flex items-center justify-between gap-gutter-sm py-gutter-xs ${
                  idx < summary.operatorBreakdown.length - 1 ? 'border-b border-neutral-20' : ''
                }`}
              >
                <span className="font-body text-body-md text-on-surface">
                  {op.operatorName} ({op.role === 'admin' ? 'Admin' : 'Penginput'})
                </span>
                <span className="font-mono text-mono-sm text-primary tabular-nums">
                  {op.transactionCount} trx · {op.pairCount} pasang
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Daftar Transaksi Siap & Link Bukti */}
      <section aria-labelledby="section-daftar-laporan" className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 id="section-daftar-laporan" className="font-title text-title-md text-on-surface">
            Daftar transaksi Siap
          </h2>
          <span className="font-label text-label-sm text-neutral-70">
            Versi {latestVersion?.versionNumber ?? 'v1.0'}
          </span>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          {readyTransactions.map((t) => {
            const ongkirLabel =
              t.shippingType === 'termasuk'
                ? `Ongkir termasuk ${formatShortRupiah(t.shippingIncludedAmount)}`
                : t.shippingType === 'terpisah'
                ? t.shippingStatus === 'Lengkap'
                  ? `Ongkir terpisah ${formatShortRupiah(t.shippingSeparateAmount)}`
                  : 'Ongkir menyusul'
                : 'Tanpa ongkir';

            return (
              <div
                key={t.id}
                className="flex items-center justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20"
              >
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span className="font-title text-title-md text-on-surface truncate">
                      {t.buyerName}
                    </span>
                    <Badge variant="neutral">{formatSessionLabel(t.sessionId, sessions)}</Badge>
                    {t.fundsStatus === 'Belum dicek' && (
                      <Badge variant="warning">Belum cek mutasi</Badge>
                    )}
                  </div>
                  <span className="font-label text-label-sm text-neutral-70">
                    {t.pairCount} pasang · {ongkirLabel} · {formatDateTimeWIB(t.createdAt)}
                  </span>
                </div>
                <div className="flex flex-col items-end gap-gutter-xs shrink-0">
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    {t.ocr.nominal ? formatRupiah(t.ocr.nominal) : '—'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewTrx(t)}
                    className="font-label text-label-sm text-primary hover:underline"
                  >
                    Link bukti &amp; foto
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tutup Penjualan CTA */}
      {isAdmin ? (
        <div className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={() => setRoute('tutup-penjualan')}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-lg rounded-md bg-primary-container text-on-primary-container font-label text-label-lg hover:bg-primary active:scale-95 transition-all duration-state-change"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              share
            </span>
            <span>Tutup Penjualan &amp; Salin Link</span>
          </button>
          <p className="font-label text-label-sm text-neutral-70 text-center">
            Sesi hanya dapat ditutup oleh Admin setelah semua antrean Perlu dicek selesai.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={() => {
              if (latestVersion?.shareUrl) {
                void navigator.clipboard?.writeText(latestVersion.shareUrl);
              }
              pushToast('success', 'Link laporan disalin.');
            }}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md bg-surface-container-high text-on-surface border border-neutral-20 font-label text-label-md hover:bg-surface-container-highest transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              content_copy
            </span>
            <span>Salin Link Laporan ({latestVersion?.versionNumber ?? 'v1.0'})</span>
          </button>
        </div>
      )}

      {/* Proof & Shoe Modal */}
      {previewTrx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bukti dan foto sepatu"
          className="fixed inset-0 z-50 bg-scrim/85 flex items-end sm:items-center justify-center p-gutter-md"
          onClick={() => setPreviewTrx(null)}
        >
          <div
            className="max-w-md w-full max-h-[85vh] overflow-y-auto rounded-lg bg-surface-container-low border border-neutral-20 p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-on-surface">
                {previewTrx.buyerName}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewTrx(null)}
                className="w-8 h-8 rounded-DEFAULT bg-surface-container-high text-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-sm text-neutral-70">Bukti pembayaran</span>
              <AppImage
                src={previewTrx.paymentProof.dataUrl}
                alt="Bukti pembayaran"
                className="w-full h-56 object-contain rounded-DEFAULT bg-surface-container-lowest border border-neutral-20"
              />
              <span className="font-label text-label-sm text-neutral-70">Foto sepatu</span>
              <div className="grid grid-cols-2 gap-gutter-sm">
                {previewTrx.shoePhotos.map((p) => (
                  <AppImage
                    key={p.id}
                    src={p.dataUrl}
                    alt="Foto sepatu"
                    className="w-full h-36 object-cover rounded-DEFAULT bg-surface-container-lowest border border-neutral-20"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

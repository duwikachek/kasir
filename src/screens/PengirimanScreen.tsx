import React, { useMemo, useState } from 'react';
import { AppImage } from '../components/AppImage';
import { Badge } from '../components/Badge';
import { useAppStore } from '../context/AppStore';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { FulfillmentStage, Transaction } from '../types/sales';
import { formatDateTimeWIB, formatRupiah, formatSessionLabel } from '../utils/format';

const STAGES: FulfillmentStage[] = ['Kemas', 'Kirim', 'Hold', 'Selesai'];
const COURIERS = ['LION', 'JNE', 'JNT'] as const;

const MINUS_PRESETS = [
  'Minus fisik / cacat saat cek packing',
  'Ukuran / model tidak sesuai',
  'Barang belum ditemukan di rak',
  'Menunggu konfirmasi pembeli',
];

export const PengirimanScreen: React.FC = () => {
  const { sessions, transactions, updateFulfillmentStage } = useAppStore();
  const [activeStage, setActiveStage] = useState<FulfillmentStage>('Kemas');
  const [search, setSearch] = useState('');
  const [resiModalTrx, setResiModalTrx] = useState<Transaction | null>(null);
  const [resiInput, setResiInput] = useState('');
  const [holdModalTrx, setHoldModalTrx] = useState<Transaction | null>(null);
  const [holdReasonInput, setHoldReasonInput] = useState('');
  const [holdError, setHoldError] = useState<string | null>(null);

  useModalBackHandler(Boolean(resiModalTrx || holdModalTrx), () => {
    setResiModalTrx(null);
    setHoldModalTrx(null);
  });

  const activeTransactions = useMemo(
    () => transactions.filter((t) => t.dataStatus !== 'Dibatalkan'),
    [transactions]
  );

  const stageCounts = useMemo(() => {
    const counts: Record<FulfillmentStage, number> = {
      Kemas: 0,
      Kirim: 0,
      Hold: 0,
      Selesai: 0,
    };
    for (const t of activeTransactions) {
      counts[t.fulfillmentStage] += 1;
    }
    return counts;
  }, [activeTransactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeTransactions.filter((t) => {
      if (t.fulfillmentStage !== activeStage) return false;
      if (!q) return true;
      return (
        t.buyerName.toLowerCase().includes(q) ||
        (t.trackingNumber ?? '').toLowerCase().includes(q)
      );
    });
  }, [activeStage, activeTransactions, search]);

  const openResiModal = (t: Transaction) => {
    setResiModalTrx(t);
    setResiInput(t.trackingNumber ?? '');
  };

  const handleConfirmShip = () => {
    if (!resiModalTrx) return;
    updateFulfillmentStage(resiModalTrx.id, 'Kirim', resiInput.trim() || undefined);
    setResiModalTrx(null);
    setResiInput('');
  };

  const openHoldModal = (t: Transaction) => {
    setHoldModalTrx(t);
    setHoldReasonInput(t.holdReason ?? '');
    setHoldError(null);
  };

  const handleConfirmHold = () => {
    if (!holdModalTrx) return;
    const reason = holdReasonInput.trim();
    if (!reason) {
      setHoldError('Tuliskan alasan minus / hold terlebih dahulu.');
      return;
    }
    void updateFulfillmentStage(holdModalTrx.id, 'Hold', undefined, reason);
    setHoldModalTrx(null);
    setHoldReasonInput('');
    setHoldError(null);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title */}
      <div className="flex items-baseline justify-between gap-gutter-sm">
        <h1 className="font-headline text-headline-lg text-on-surface">Pengiriman</h1>
        <span className="font-mono text-mono-sm text-primary tabular-nums">
          {activeTransactions.length} paket
        </span>
      </div>

      {/* 4-Alur Pipeline Summary Strip */}
      <section aria-label="Ringkasan alur pengiriman" className="grid grid-cols-4 gap-gutter-sm">
        {STAGES.map((stage) => {
          const isSelected = activeStage === stage;
          const colorClass =
            stage === 'Kemas'
              ? 'text-primary'
              : stage === 'Hold'
              ? 'text-warning'
              : stage === 'Selesai'
              ? 'text-success'
              : 'text-on-surface';
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setActiveStage(stage)}
              className={`h-full flex flex-col items-center justify-center gap-gutter-xs p-gutter-sm rounded-md bg-surface-container-low border transition-colors duration-state-change ${
                isSelected ? 'border-primary-container' : 'border-neutral-20'
              }`}
            >
              <span className={`font-mono text-mono-lg tabular-nums ${colorClass}`}>
                {stageCounts[stage]}
              </span>
              <span
                className={`font-label text-label-sm ${
                  isSelected ? 'text-on-surface' : 'text-neutral-70'
                }`}
              >
                {stage}
              </span>
            </button>
          );
        })}
      </section>

      {/* Search Input */}
      <label className="flex flex-col gap-gutter-xs w-full">
        <span className="sr-only">Cari pengiriman</span>
        <div className="relative flex items-center">
          <span
            className="material-symbols-outlined absolute left-gutter-md text-neutral-70 text-title-md pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pembeli atau ekspedisi"
            className="w-full pl-10 pr-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md placeholder:text-neutral-50 focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none transition-colors duration-state-change"
          />
        </div>
      </label>

      {/* 4-Stage Tabs */}
      <div
        role="tablist"
        aria-label="Alur pengiriman"
        className="grid grid-cols-4 gap-gutter-xs p-gutter-xs rounded-md bg-surface-container-lowest border border-neutral-20"
      >
        {STAGES.map((stage) => {
          const active = activeStage === stage;
          return (
            <button
              key={stage}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveStage(stage)}
              className={`py-gutter-sm px-gutter-xs rounded-DEFAULT font-label text-label-sm text-center transition-colors duration-state-change ${
                active
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-neutral-70 hover:text-on-surface'
              }`}
            >
              {stage}
            </button>
          );
        })}
      </div>

      {/* Stage Cards */}
      <div className="flex flex-col gap-gutter-md">
        {filtered.length === 0 ? (
          <div className="p-gutter-xl rounded-md bg-surface-container-low border border-neutral-20 text-center font-body text-body-md text-neutral-70">
            Tidak ada paket di tahap {activeStage}.
          </div>
        ) : (
          filtered.map((t) => {
            const thumb = t.shoePhotos[0]?.dataUrl ?? t.paymentProof.dataUrl;
            const isUnpaidDp = t.paymentType === 'dp' && !t.settlementProof;
            const ongkirSummary =
              t.shippingType === 'termasuk'
                ? `Ongkir termasuk ${formatRupiah(t.shippingIncludedAmount)}`
                : t.shippingType === 'terpisah'
                ? t.shippingStatus === 'Ongkir menyusul'
                  ? 'Menunggu bukti ongkir menyusul'
                  : `Ongkir terpisah ${formatRupiah(t.shippingSeparateAmount)}`
                : 'Tanpa ongkir';

            return (
              <article
                key={t.id}
                className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
              >
                <header className="flex items-start gap-gutter-md">
                  <AppImage
                    src={thumb}
                    alt={`Sepatu pesanan ${t.buyerName}`}
                    className="w-14 h-14 object-cover rounded-DEFAULT shrink-0 bg-surface-container"
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <h2 className="font-title text-title-md text-on-surface truncate">
                        {t.buyerName}
                      </h2>
                      <span className="font-mono text-mono-sm text-primary tabular-nums shrink-0">
                        {t.pairCount} pasang
                      </span>
                    </div>

                    {t.trackingNumber ? (
                      <p className="font-mono text-mono-sm text-neutral-70">
                        Ekspedisi: {t.trackingNumber} · {formatDateTimeWIB(t.createdAt)}
                      </p>
                    ) : (
                      <p
                        className={`font-label text-label-sm ${
                          t.shippingStatus === 'Ongkir menyusul'
                            ? 'text-warning'
                            : 'text-neutral-70'
                        }`}
                      >
                        {ongkirSummary} · {formatDateTimeWIB(t.createdAt)}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
                      <Badge variant="neutral">{formatSessionLabel(t.sessionId, sessions)}</Badge>
                      {activeStage === 'Kemas' && (
                        <Badge
                          variant={t.fundsStatus === 'Dana sudah masuk' ? 'success' : 'neutral'}
                        >
                          {t.fundsStatus === 'Dana sudah masuk' ? 'Dana masuk' : 'Siap dikemas'}
                        </Badge>
                      )}
                      {activeStage === 'Kirim' && <Badge variant="warning">Dalam pengiriman</Badge>}
                      {activeStage === 'Hold' && (
                        <Badge variant="warning">
                          {isUnpaidDp
                            ? 'Hold · Belum lunas DP'
                            : t.holdReason
                            ? 'Hold · Ada Minus'
                            : 'Hold'}
                        </Badge>
                      )}
                      {activeStage === 'Selesai' && <Badge variant="success">Selesai</Badge>}
                    </div>

                    {activeStage === 'Hold' && t.holdReason && (
                      <div className="mt-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT bg-warning/10 border border-warning/30">
                        <p className="font-label text-label-sm text-warning">
                          Alasan Hold / Minus: {t.holdReason}
                        </p>
                      </div>
                    )}

                    {t.note && (
                      <div className="mt-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT bg-primary/10 border border-primary/25">
                        <p className="font-label text-label-sm text-on-surface">
                          <span className="text-primary font-semibold">Note:</span> {t.note}
                        </p>
                      </div>
                    )}
                  </div>
                </header>

                {activeStage !== 'Selesai' && (
                  <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-neutral-20">
                    {activeStage !== 'Hold' && (
                      <button
                        type="button"
                        onClick={() => openHoldModal(t)}
                        className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-high text-warning border border-warning/40 font-label text-label-md hover:bg-warning/10 transition-colors duration-state-change"
                      >
                        Hold / Minus
                      </button>
                    )}

                    {activeStage === 'Kemas' && (
                      <button
                        type="button"
                        onClick={() => openResiModal(t)}
                        className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors duration-state-change"
                      >
                        Tandai Kirim
                      </button>
                    )}

                    {activeStage === 'Kirim' && (
                      <button
                        type="button"
                        onClick={() => updateFulfillmentStage(t.id, 'Selesai')}
                        className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors duration-state-change"
                      >
                        Tandai Selesai
                      </button>
                    )}

                    {activeStage === 'Hold' && (
                      <button
                        type="button"
                        disabled={isUnpaidDp}
                        onClick={() => updateFulfillmentStage(t.id, 'Kemas')}
                        className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors duration-state-change disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {isUnpaidDp ? 'Menunggu Pelunasan DP' : 'Lanjut Kemas'}
                      </button>
                    )}
                  </footer>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Ekspedisi Input Modal */}
      {resiModalTrx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pilih ekspedisi pengiriman"
          className="fixed inset-0 z-50 bg-scrim/85 flex items-end sm:items-center justify-center p-gutter-md"
          onClick={() => setResiModalTrx(null)}
        >
          <div
            className="max-w-md w-full rounded-lg bg-surface-container-low border border-neutral-20 p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-headline text-headline-md text-on-surface">
              Kirim pesanan · {resiModalTrx.buyerName}
            </h2>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Pilih ekspedisi (opsional)
              </span>
              <div className="grid grid-cols-3 gap-gutter-sm">
                {COURIERS.map((courier) => {
                  const selected = resiInput === courier;
                  return (
                    <button
                      key={courier}
                      type="button"
                      onClick={() => setResiInput((prev) => (prev === courier ? '' : courier))}
                      className={`py-gutter-md px-gutter-sm rounded-md border font-label text-label-md text-center transition-colors duration-state-change ${
                        selected
                          ? 'bg-primary-container text-on-primary-container border-primary-container'
                          : 'bg-surface-container-lowest text-on-surface border-neutral-20 hover:border-outline'
                      }`}
                    >
                      {courier}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => setResiModalTrx(null)}
                className="py-gutter-sm rounded-DEFAULT bg-surface-container-high text-on-surface font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmShip}
                className="py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md"
              >
                Konfirmasi Kirim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hold / Minus Modal */}
      {holdModalTrx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hold pengiriman karena minus"
          className="fixed inset-0 z-50 bg-scrim/85 flex items-end sm:items-center justify-center p-gutter-md"
          onClick={() => setHoldModalTrx(null)}
        >
          <div
            className="max-w-md w-full rounded-lg bg-surface-container-low border border-neutral-20 p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-headline text-headline-md text-on-surface">
              Hold / Ada Minus · {holdModalTrx.buyerName}
            </h2>
            <p className="font-body text-body-md text-neutral-70">
              Pilih atau tuliskan alasan minus saat pengecekan packing agar paket ditahan di
              status Hold.
            </p>

            <div className="flex flex-wrap gap-gutter-xs">
              {MINUS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setHoldReasonInput(preset);
                    setHoldError(null);
                  }}
                  className={`px-gutter-sm py-gutter-xs rounded-full border font-label text-label-sm transition-colors ${
                    holdReasonInput === preset
                      ? 'bg-warning/20 border-warning text-warning'
                      : 'bg-surface-container-lowest border-neutral-20 text-neutral-80 hover:border-outline'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Catatan alasan minus <span className="text-error">*</span>
              </span>
              <textarea
                rows={3}
                placeholder="Contoh: Sol kiri sedikit menganga, menunggu konfirmasi pembeli"
                value={holdReasonInput}
                onChange={(e) => {
                  setHoldReasonInput(e.target.value);
                  setHoldError(null);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md placeholder:text-neutral-50 focus:border-primary-container focus:outline-none"
              />
            </label>

            {holdError && (
              <p role="alert" className="font-label text-label-sm text-error">
                {holdError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => setHoldModalTrx(null)}
                className="py-gutter-sm rounded-DEFAULT bg-surface-container-high text-on-surface font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmHold}
                className="py-gutter-sm rounded-DEFAULT bg-warning-container text-on-warning-container font-label text-label-md"
              >
                Simpan Hold
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

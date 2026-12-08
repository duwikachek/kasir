import React, { useMemo, useState } from 'react';
import { AppImage } from '../components/AppImage';
import { Badge } from '../components/Badge';
import { useAppStore } from '../context/AppStore';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { ImageAttachment, Transaction } from '../types/sales';
import { computeFileFingerprint } from '../utils/calculations';
import {
  formatDateTimeShort,
  formatDateTimeWIB,
  formatRupiah,
  formatSessionLabel,
} from '../utils/format';
import { compressImageForUpload } from '../utils/imageCompress';

type FilterTab = 'semua' | 'siap' | 'dicek' | 'dp' | 'batal';

export const TransaksiScreen: React.FC = () => {
  const {
    currentUser,
    sessions,
    transactions,
    markFundsReceived,
    updateTransactionDetails,
    cancelTransaction,
    attachSeparateShippingProof,
    attachSettlementProof,
    setRoute,
    pushToast,
  } = useAppStore();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterTab>('semua');
  const [detailTrx, setDetailTrx] = useState<Transaction | null>(null);
  const [editTrx, setEditTrx] = useState<Transaction | null>(null);
  const [ongkirTrx, setOngkirTrx] = useState<Transaction | null>(null);
  const [dpTrx, setDpTrx] = useState<Transaction | null>(null);

  // Edit modal state
  const [editBuyer, setEditBuyer] = useState('');
  const [editPairs, setEditPairs] = useState(1);
  const [editDiscount, setEditDiscount] = useState('0');
  const [editShipInc, setEditShipInc] = useState('0');
  const [editShipSep, setEditShipSep] = useState('0');

  // Separate shipping modal state
  const [sepAmount, setSepAmount] = useState('');
  const [sepProof, setSepProof] = useState<ImageAttachment | null>(null);

  // DP settlement modal state
  const [settleAmount, setSettleAmount] = useState('');
  const [settleProof, setSettleProof] = useState<ImageAttachment | null>(null);

  useModalBackHandler(Boolean(detailTrx || editTrx || ongkirTrx || dpTrx), () => {
    setDetailTrx(null);
    setEditTrx(null);
    setOngkirTrx(null);
    setDpTrx(null);
  });

  const isAdmin = currentUser?.role === 'admin';
  const isAtasan = currentUser?.role === 'atasan';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filter === 'siap' && t.dataStatus !== 'Siap') return false;
      if (filter === 'dicek' && t.dataStatus !== 'Perlu dicek' && t.dataStatus !== 'Diproses') {
        return false;
      }
      if (filter === 'dp' && (t.dataStatus === 'Dibatalkan' || t.paymentType !== 'dp' || Boolean(t.settlementProof))) {
        return false;
      }
      if (filter === 'batal' && t.dataStatus !== 'Dibatalkan') return false;

      if (!q) return true;
      return (
        t.buyerName.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.ocr.referenceNumber.toLowerCase().includes(q) ||
        t.operatorName.toLowerCase().includes(q)
      );
    });
  }, [filter, search, transactions]);

  const openEdit = (t: Transaction) => {
    setEditTrx(t);
    setEditBuyer(t.buyerName);
    setEditPairs(t.pairCount);
    setEditDiscount(String(t.discountAmount));
    setEditShipInc(String(t.shippingIncludedAmount));
    setEditShipSep(String(t.shippingSeparateAmount));
  };

  const handleSaveEdit = async () => {
    if (!editTrx) return;
    const res = await updateTransactionDetails(editTrx.id, editTrx.version, {
      buyerName: editBuyer,
      pairCount: editPairs,
      discountAmount: Number(editDiscount || 0),
      shippingIncludedAmount: Number(editShipInc || 0),
      shippingSeparateAmount: Number(editShipSep || 0),
    });
    if (!res.ok) {
      pushToast('error', res.error ?? 'Gagal menyimpan perubahan.');
      return;
    }
    setEditTrx(null);
  };

  const handleUploadSepProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
    const fingerprint = await computeFileFingerprint(file);
    setSepProof({
      id: `ship-${Date.now()}`,
      name: file.name,
      dataUrl,
      fingerprint,
      createdAt: new Date().toISOString(),
    });
  };

  const readImageAttachment = async (file: File): Promise<ImageAttachment> => {
    const fingerprint = await computeFileFingerprint(file);
    const dataUrl = await compressImageForUpload(file, 1100, 0.75);
    return {
      id: `file-${Date.now()}`,
      name: file.name,
      dataUrl,
      fingerprint,
      createdAt: new Date().toISOString(),
    };
  };

  const handleUploadSettleProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSettleProof(await readImageAttachment(file));
    e.target.value = '';
  };

  const handleSaveSettleProof = () => {
    if (!dpTrx) return;
    const num = Number(settleAmount);
    if (!num || num <= 0) {
      pushToast('error', 'Nominal pelunasan harus lebih dari Rp0.');
      return;
    }
    if (!settleProof) {
      pushToast('error', 'Unggah gambar bukti transfer pelunasan terlebih dahulu.');
      return;
    }
    void attachSettlementProof(dpTrx.id, num, settleProof);
    setDpTrx(null);
    setSettleAmount('');
    setSettleProof(null);
  };

  const handleSaveSepProof = () => {
    if (!ongkirTrx) return;
    const num = Number(sepAmount);
    if (!num || num <= 0) {
      pushToast('error', 'Nominal ongkir harus lebih dari Rp0.');
      return;
    }
    const proof: ImageAttachment = sepProof ?? {
      id: `ship-sample-${Date.now()}`,
      name: `Ongkir_${ongkirTrx.buyerName.replace(/\s+/g, '_')}.jpg`,
      dataUrl: ongkirTrx.paymentProof.dataUrl,
      fingerprint: `ship-sample-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    attachSeparateShippingProof(ongkirTrx.id, num, proof);
    setOngkirTrx(null);
    setSepAmount('');
    setSepProof(null);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title */}
      <div className="flex items-baseline justify-between gap-gutter-sm">
        <h1 className="font-headline text-headline-lg text-on-surface">Transaksi</h1>
        <span className="font-mono text-mono-sm text-primary tabular-nums">
          {filtered.length} transaksi
        </span>
      </div>

      {/* Search Input */}
      <label className="flex flex-col gap-gutter-xs w-full">
        <span className="sr-only">Cari transaksi</span>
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
            placeholder="Cari nama pembeli atau referensi"
            className="w-full pl-10 pr-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md placeholder:text-neutral-50 focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none transition-colors duration-state-change"
          />
        </div>
      </label>

      {/* Filter Status Tabs */}
      <div
        role="tablist"
        aria-label="Filter status transaksi"
        className="grid grid-cols-5 gap-gutter-xs p-gutter-xs rounded-md bg-surface-container-lowest border border-neutral-20"
      >
        {(
          [
            { id: 'semua', label: 'Semua' },
            { id: 'siap', label: 'Siap' },
            { id: 'dicek', label: 'Dicek' },
            { id: 'dp', label: 'DP' },
            { id: 'batal', label: 'Batal' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`py-gutter-sm px-gutter-xs rounded-DEFAULT font-label text-label-sm text-center transition-colors duration-state-change ${
                active
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-neutral-70 hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Transaction Cards */}
      <section aria-label="Daftar transaksi" className="flex flex-col gap-gutter-md">
        {filtered.length === 0 ? (
          <div className="p-gutter-xl rounded-md bg-surface-container-low border border-neutral-20 text-center font-body text-body-md text-neutral-70">
            Tidak ada transaksi yang cocok dengan filter.
          </div>
        ) : (
          filtered.map((t) => {
            const isCancelled = t.dataStatus === 'Dibatalkan';
            const thumb = t.shoePhotos[0]?.dataUrl ?? t.paymentProof.dataUrl;
            return (
              <article
                key={t.id}
                className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
              >
                <header className="flex items-start gap-gutter-md">
                  <AppImage
                    src={thumb}
                    alt={`Foto sepatu ${t.buyerName}`}
                    className={`w-14 h-14 object-cover rounded-DEFAULT shrink-0 bg-surface-container ${
                      isCancelled ? 'opacity-55' : ''
                    }`}
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <h2
                        className={`font-title text-title-md truncate ${
                          isCancelled ? 'text-neutral-70 line-through' : 'text-on-surface'
                        }`}
                      >
                        {t.buyerName}
                      </h2>
                      <span
                        className={`font-mono text-mono-md tabular-nums shrink-0 ${
                          isCancelled
                            ? 'text-neutral-70'
                            : t.dataStatus === 'Perlu dicek'
                            ? 'text-primary'
                            : 'text-on-surface'
                        }`}
                      >
                        {t.ocr.nominal ? formatRupiah(t.ocr.nominal) : '—'}
                      </span>
                    </div>

                    <p className="font-label text-label-sm text-neutral-70">
                      {t.pairCount} pasang · {t.ocr.sourceBank || 'OCR'} ·{' '}
                      {formatDateTimeWIB(t.createdAt)} · {t.operatorName}
                    </p>

                    <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
                      <Badge variant="neutral">{formatSessionLabel(t.sessionId, sessions)}</Badge>
                      {t.dataStatus === 'Siap' && <Badge variant="success">Siap</Badge>}
                      {t.dataStatus === 'Perlu dicek' && <Badge variant="warning">Perlu dicek</Badge>}
                      {t.dataStatus === 'Diproses' && <Badge variant="neutral">Diproses OCR</Badge>}
                      {t.dataStatus === 'Dibatalkan' && <Badge variant="error">Dibatalkan</Badge>}
                      {t.pendingOfflineSync && (
                        <Badge variant="warning">Antrean Offline</Badge>
                      )}

                      {!isCancelled && t.dataStatus !== 'Diproses' && (
                        <Badge
                          variant={t.fundsStatus === 'Dana sudah masuk' ? 'success' : 'warning'}
                        >
                          {t.fundsStatus === 'Dana sudah masuk' ? 'Dana masuk' : 'Dana belum dicek'}
                        </Badge>
                      )}

                      {t.shippingStatus === 'Ongkir menyusul' && !isCancelled && (
                        <Badge variant="warning">Ongkir menyusul</Badge>
                      )}

                      {!isCancelled && t.paymentType === 'dp' && !t.settlementProof && (
                        <Badge variant="warning">
                          DP · Sisa{' '}
                          {formatRupiah(
                            Math.max(
                              0,
                              (t.agreedTotalAmount ?? 0) - (t.ocr.nominal ?? t.dpAmount ?? 0)
                            )
                          )}
                        </Badge>
                      )}

                      {!isCancelled && t.paymentType === 'dp' && Boolean(t.settlementProof) && (
                        <Badge
                          variant={
                            t.settlementFundsStatus === 'Dana sudah masuk' ? 'success' : 'primary'
                          }
                        >
                          {t.settlementFundsStatus === 'Dana sudah masuk'
                            ? 'DP Lunas · Dana masuk'
                            : 'DP Lunas · Cek dana'}
                        </Badge>
                      )}

                      {!isCancelled && t.fulfillmentStage === 'Hold' && t.holdReason && (
                        <Badge variant="warning">Hold · {t.holdReason}</Badge>
                      )}
                    </div>

                    {t.note && (
                      <div className="mt-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT bg-primary/10 border border-primary/25">
                        <p className="font-label text-label-sm text-on-surface">
                          <span className="text-primary font-semibold">Note:</span> {t.note}
                        </p>
                      </div>
                    )}
                  </div>
                </header>

                <footer className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-neutral-20">
                  <button
                    type="button"
                    onClick={() => setDetailTrx(t)}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-high text-on-surface border border-neutral-20 font-label text-label-md hover:bg-surface-container-highest transition-colors duration-state-change"
                  >
                    Lihat Bukti
                  </button>

                  {!isAtasan && !isCancelled && t.paymentType === 'dp' && !t.settlementProof && (
                    <button
                      type="button"
                      onClick={() => {
                        const paidDp = t.ocr.nominal ?? t.dpAmount ?? 0;
                        const sisa = Math.max(0, (t.agreedTotalAmount ?? 0) - paidDp);
                        setDpTrx(t);
                        setSettleAmount(sisa > 0 ? String(sisa) : '');
                        setSettleProof(null);
                      }}
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT bg-warning-container text-on-warning-container font-label text-label-md hover:opacity-90 transition-opacity"
                    >
                      Upload Pelunasan
                    </button>
                  )}

                  {isAdmin &&
                    !isCancelled &&
                    t.paymentType === 'dp' &&
                    Boolean(t.settlementProof) &&
                    t.settlementFundsStatus !== 'Dana sudah masuk' && (
                      <button
                        type="button"
                        onClick={() => markFundsReceived(t.id, 'settlement')}
                        className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors duration-state-change"
                      >
                        Tandai Pelunasan Masuk
                      </button>
                    )}

                  {!isAtasan && !isCancelled && t.shippingStatus === 'Ongkir menyusul' && (
                    <button
                      type="button"
                      onClick={() => {
                        setOngkirTrx(t);
                        setSepAmount('');
                        setSepProof(null);
                      }}
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT bg-warning-container text-on-warning-container font-label text-label-md hover:opacity-90 transition-opacity"
                    >
                      Lengkapi Ongkir
                    </button>
                  )}

                  {!isAtasan && t.dataStatus === 'Perlu dicek' && (
                    <button
                      type="button"
                      onClick={() => setRoute('perlu-dicek')}
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors duration-state-change"
                    >
                      Periksa Data
                    </button>
                  )}

                  {!isAtasan && t.dataStatus === 'Siap' && (
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-high text-on-surface border border-neutral-20 font-label text-label-md hover:bg-surface-container-highest transition-colors duration-state-change"
                    >
                      Ubah
                    </button>
                  )}

                  {isAdmin && t.dataStatus === 'Siap' && t.fundsStatus === 'Belum dicek' && (
                    <button
                      type="button"
                      onClick={() => markFundsReceived(t.id, 'main')}
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors duration-state-change"
                    >
                      Tandai Dana Masuk
                    </button>
                  )}
                </footer>
              </article>
            );
          })
        )}
      </section>

      {/* Detail & Proof Modal */}
      {detailTrx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detail bukti dan riwayat"
          className="fixed inset-0 z-50 bg-scrim/85 flex items-end sm:items-center justify-center p-gutter-md"
          onClick={() => setDetailTrx(null)}
        >
          <div
            className="max-w-md w-full max-h-[88vh] overflow-y-auto rounded-lg bg-surface-container-low border border-neutral-20 p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  {detailTrx.buyerName}
                </h2>
                <span className="font-mono text-mono-sm text-neutral-70">{detailTrx.id}</span>
              </div>
              <button
                type="button"
                onClick={() => setDetailTrx(null)}
                className="w-9 h-9 rounded-DEFAULT bg-surface-container-high text-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-neutral-70">Bukti Pembayaran</span>
                <AppImage
                  src={detailTrx.paymentProof.dataUrl}
                  alt="Bukti pembayaran"
                  className="w-full h-44 object-contain rounded-DEFAULT bg-surface-container-lowest border border-neutral-20"
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-neutral-70">
                  Foto Sepatu ({detailTrx.shoePhotos.length})
                </span>
                <AppImage
                  src={detailTrx.shoePhotos[0]?.dataUrl}
                  alt="Foto sepatu"
                  className="w-full h-44 object-cover rounded-DEFAULT bg-surface-container-lowest border border-neutral-20"
                />
              </div>
            </div>

            {detailTrx.shippingProof && (
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-neutral-70">
                  Bukti Ongkir Terpisah ({formatRupiah(detailTrx.shippingSeparateAmount)})
                </span>
                <AppImage
                  src={detailTrx.shippingProof.dataUrl}
                  alt="Bukti ongkir"
                  className="w-full h-36 object-contain rounded-DEFAULT bg-surface-container-lowest border border-neutral-20"
                />
              </div>
            )}

            <div className="flex flex-col gap-gutter-xs p-gutter-md rounded-DEFAULT bg-surface-container-lowest border border-neutral-20 font-label text-label-sm">
              <div className="flex justify-between">
                <span className="text-neutral-70">Nominal bukti</span>
                <span className="font-mono text-on-surface">
                  {detailTrx.ocr.nominal ? formatRupiah(detailTrx.ocr.nominal) : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-70">No. Referensi</span>
                <span className="font-mono text-on-surface">
                  {detailTrx.ocr.referenceNumber || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-70">Ongkir ({detailTrx.shippingType})</span>
                <span className="font-mono text-on-surface">
                  {detailTrx.shippingType === 'termasuk'
                    ? formatRupiah(detailTrx.shippingIncludedAmount)
                    : detailTrx.shippingType === 'terpisah'
                    ? formatRupiah(detailTrx.shippingSeparateAmount)
                    : 'Rp0'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-70">Potongan harga</span>
                <span className="font-mono text-on-surface">
                  {formatRupiah(detailTrx.discountAmount)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Riwayat perubahan</span>
              <ul className="flex flex-col gap-gutter-xs">
                {detailTrx.history.map((h) => (
                  <li
                    key={h.id}
                    className="p-gutter-sm rounded-DEFAULT bg-surface-container border border-neutral-20 flex flex-col gap-0.5"
                  >
                    <div className="flex justify-between gap-gutter-xs font-label text-label-sm">
                      <span className="text-primary">{h.userName}</span>
                      <span className="font-mono text-neutral-70">
                        {formatDateTimeShort(h.timestamp)}
                      </span>
                    </div>
                    <span className="font-body text-body-md text-on-surface">{h.action}</span>
                    {(h.oldValue || h.newValue) && (
                      <span className="font-mono text-mono-sm text-neutral-70">
                        {h.oldValue ?? '—'} → {h.newValue ?? '—'}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {!isAtasan && detailTrx.dataStatus !== 'Dibatalkan' && (
              <button
                type="button"
                onClick={() => {
                  cancelTransaction(detailTrx.id, detailTrx.version, 'Dibatalkan dari daftar');
                  setDetailTrx(null);
                }}
                className="w-full py-gutter-sm rounded-DEFAULT bg-error-container text-on-error-container font-label text-label-md hover:opacity-90"
              >
                Batalkan Transaksi
              </button>
            )}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editTrx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ubah transaksi"
          className="fixed inset-0 z-50 bg-scrim/85 flex items-end sm:items-center justify-center p-gutter-md"
          onClick={() => setEditTrx(null)}
        >
          <div
            className="max-w-md w-full rounded-lg bg-surface-container-low border border-neutral-20 p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-headline text-headline-md text-on-surface">Ubah transaksi</h2>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Nama pembeli</span>
              <input
                type="text"
                value={editBuyer}
                onChange={(e) => setEditBuyer(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Jumlah pasang</span>
              <input
                type="number"
                min={1}
                value={editPairs}
                onChange={(e) => setEditPairs(Math.max(1, Number(e.target.value)))}
                className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono"
              />
            </label>
            {editTrx.shippingType === 'termasuk' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Ongkir termasuk (Rp)
                </span>
                <input
                  type="number"
                  min={0}
                  value={editShipInc}
                  onChange={(e) => setEditShipInc(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono"
                />
              </label>
            )}
            {editTrx.shippingType === 'terpisah' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Ongkir terpisah (Rp)
                </span>
                <input
                  type="number"
                  min={0}
                  value={editShipSep}
                  onChange={(e) => setEditShipSep(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono"
                />
              </label>
            )}
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Potongan harga (Rp)</span>
              <input
                type="number"
                min={0}
                value={editDiscount}
                onChange={(e) => setEditDiscount(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono"
              />
            </label>
            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setEditTrx(null)}
                className="py-gutter-sm rounded-DEFAULT bg-surface-container-high text-on-surface font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lengkapi Ongkir Menyusul Modal */}
      {ongkirTrx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Lengkapi bukti ongkir menyusul"
          className="fixed inset-0 z-50 bg-scrim/85 flex items-end sm:items-center justify-center p-gutter-md"
          onClick={() => setOngkirTrx(null)}
        >
          <div
            className="max-w-md w-full rounded-lg bg-surface-container-low border border-neutral-20 p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-headline text-headline-md text-on-surface">
              Lengkapi ongkir · {ongkirTrx.buyerName}
            </h2>
            <p className="font-body text-body-md text-neutral-70">
              Bukti ongkir ditambahkan ke transaksi yang sama sehingga jumlah sepatu tetap{' '}
              {ongkirTrx.pairCount} pasang.
            </p>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Nominal ongkir (Rp)
              </span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="Contoh: 20000"
                value={sepAmount}
                onChange={(e) => setSepAmount(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Gambar bukti ongkir
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadSepProof}
                className="font-label text-label-sm text-neutral-80"
              />
            </label>
            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setOngkirTrx(null)}
                className="py-gutter-sm rounded-DEFAULT bg-surface-container-high text-on-surface font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveSepProof}
                className="py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md"
              >
                Simpan Ongkir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Pelunasan DP Modal */}
      {dpTrx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Upload bukti pelunasan DP"
          className="fixed inset-0 z-50 bg-scrim/85 flex items-end sm:items-center justify-center p-gutter-md"
          onClick={() => setDpTrx(null)}
        >
          <div
            className="max-w-md w-full rounded-lg bg-surface-container-low border border-neutral-20 p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-headline text-headline-md text-on-surface">
              Pelunasan DP · {dpTrx.buyerName}
            </h2>
            <p className="font-body text-body-md text-neutral-70">
              Total kesepakatan {formatRupiah(dpTrx.agreedTotalAmount ?? 0)} · DP dibayar{' '}
              {formatRupiah(dpTrx.ocr.nominal ?? dpTrx.dpAmount ?? 0)}. Bukti pelunasan
              ditambahkan ke transaksi yang sama ({dpTrx.pairCount} pasang).
            </p>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Nominal pelunasan (Rp)
              </span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="Contoh: 300000"
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Gambar bukti transfer pelunasan
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadSettleProof}
                className="font-label text-label-sm text-neutral-80"
              />
            </label>
            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setDpTrx(null)}
                className="py-gutter-sm rounded-DEFAULT bg-surface-container-high text-on-surface font-label text-label-md"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveSettleProof}
                className="py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md"
              >
                Simpan Pelunasan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

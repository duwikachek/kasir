import React, { useEffect, useState } from 'react';
import { AppImage } from '../components/AppImage';
import { Badge } from '../components/Badge';
import { useAppStore } from '../context/AppStore';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { formatTimeWIB } from '../utils/format';

export const PerluDicekScreen: React.FC = () => {
  const {
    transactions,
    approveCheckedTransaction,
    cancelTransaction,
    setRoute,
  } = useAppStore();

  const queue = transactions.filter((t) => t.dataStatus === 'Perlu dicek');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useModalBackHandler(zoomOpen, () => setZoomOpen(false));

  const safeIndex = Math.min(selectedIndex, Math.max(0, queue.length - 1));
  const current = queue[safeIndex];

  const [nominal, setNominal] = useState('');
  const [transferDateTime, setTransferDateTime] = useState('');
  const [sourceBank, setSourceBank] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [recipientName, setRecipientName] = useState('');

  useEffect(() => {
    if (!current) return;
    setNominal(current.ocr.nominal ? String(current.ocr.nominal) : '');
    setTransferDateTime(current.ocr.transferDateTime || '');
    setSourceBank(current.ocr.sourceBank || '');
    setReferenceNumber(current.ocr.referenceNumber || '');
    setRecipientName(current.ocr.recipientName || 'JUARA THRIFT');
    setErrorMsg(null);
  }, [current?.id, current?.version]);

  if (queue.length === 0) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-on-surface">Perlu dicek</h1>
          <Badge variant="success">0 antrean</Badge>
        </div>

        <div className="flex flex-col items-center justify-center gap-gutter-md p-gutter-xl rounded-md bg-surface-container-low border border-neutral-20 text-center">
          <div className="w-12 h-12 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              verified
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-md text-on-surface">Semua bukti sudah beres</h2>
            <p className="font-body text-body-md text-neutral-70">
              Tidak ada transaksi yang perlu diperiksa saat ini. Sesi penjualan siap direkap.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoute('laporan')}
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors duration-state-change"
          >
            <span>Lihat Laporan</span>
          </button>
        </div>
      </div>
    );
  }

  const handleApprove = async () => {
    const num = Number(nominal);
    const res = await approveCheckedTransaction(current.id, current.version, {
      nominal: num,
      transferDateTime: transferDateTime.trim(),
      sourceBank: sourceBank.trim(),
      referenceNumber: referenceNumber.trim(),
      recipientName: recipientName.trim(),
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal menyetujui data.');
    }
  };

  const handleCancel = async () => {
    const res = await cancelTransaction(
      current.id,
      current.version,
      'Dibatalkan saat pemeriksaan bukti'
    );
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal membatalkan.');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title & Queue Counter */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <h1 className="font-headline text-headline-lg text-on-surface">Perlu dicek</h1>
        <Badge variant="warning">{queue.length} perlu dicek</Badge>
      </div>

      {/* Queue Navigator */}
      <div className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded-md bg-surface-container-low border border-neutral-20">
        <button
          type="button"
          onClick={() => setSelectedIndex((i) => (i > 0 ? i - 1 : queue.length - 1))}
          aria-label="Antrean sebelumnya"
          className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-surface-container-high text-on-surface hover:bg-surface-container-highest transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            chevron_left
          </span>
        </button>
        <div className="flex flex-col items-center text-center min-w-0">
          <span className="font-label text-label-md text-on-surface truncate">
            Item {safeIndex + 1} dari {queue.length} · {current.buyerName}
          </span>
          <span className="font-label text-label-sm text-neutral-70">
            {current.pairCount} pasang · Input {formatTimeWIB(current.createdAt)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSelectedIndex((i) => (i + 1) % queue.length)}
          aria-label="Antrean berikutnya"
          className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-surface-container-high text-on-surface hover:bg-surface-container-highest transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            chevron_right
          </span>
        </button>
      </div>

      {/* Alasan Perlu Dicek Banner */}
      <div className="flex items-start gap-gutter-sm p-gutter-md rounded-md bg-warning-container text-on-warning-container">
        <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
          warning
        </span>
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md">
            {current.flagReason || 'Data bukti perlu diverifikasi'}
          </span>
          <span className="font-label text-label-sm">
            Cocokkan data di bawah dengan foto bukti transfer sebelum menyetujui.
          </span>
        </div>
      </div>

      {current.note && (
        <div className="px-gutter-md py-gutter-sm rounded-md bg-primary/10 border border-primary/25">
          <p className="font-label text-label-sm text-on-surface">
            <span className="text-primary font-semibold">Note:</span> {current.note}
          </p>
        </div>
      )}

      {/* Proof Image Preview */}
      <section
        aria-labelledby="section-bukti-cek"
        className="flex flex-col gap-gutter-sm p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 id="section-bukti-cek" className="font-title text-title-md text-on-surface">
            Foto bukti transfer
          </h2>
          <span className="font-mono text-mono-sm text-neutral-70">{current.id}</span>
        </div>
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          className="relative rounded-DEFAULT overflow-hidden bg-surface-container-lowest border border-neutral-20 group"
        >
          <AppImage
            src={current.paymentProof.dataUrl}
            alt={`Foto bukti transfer ${current.buyerName}`}
            className="w-full h-56 object-contain"
          />
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-surface-container-lowest/90 text-on-surface font-label text-label-sm border border-neutral-20">
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              zoom_in
            </span>
            <span>Perbesar</span>
          </span>
        </button>
      </section>

      {/* Editable Data Form */}
      <section
        aria-labelledby="section-perbaiki"
        className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
      >
        <h2 id="section-perbaiki" className="font-title text-title-md text-on-surface">
          Perbaiki data transaksi
        </h2>

        <label className="flex flex-col gap-gutter-xs w-full">
          <span className="font-label text-label-md text-on-surface">Nominal transfer (Rp)</span>
          <input
            type="number"
            inputMode="numeric"
            placeholder="Isi nominal sesuai bukti"
            value={nominal}
            onChange={(e) => {
              setNominal(e.target.value);
              setErrorMsg(null);
            }}
            className="w-full px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-primary-container text-on-surface font-mono text-mono-md tabular-nums focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs w-full">
            <span className="font-label text-label-md text-on-surface">Tanggal &amp; jam</span>
            <input
              type="text"
              placeholder="29/11 14:16"
              value={transferDateTime}
              onChange={(e) => setTransferDateTime(e.target.value)}
              className="w-full px-gutter-md py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-sm tabular-nums focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs w-full">
            <span className="font-label text-label-md text-on-surface">Bank / e-wallet</span>
            <input
              type="text"
              placeholder="BCA"
              value={sourceBank}
              onChange={(e) => setSourceBank(e.target.value)}
              className="w-full px-gutter-md py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-gutter-xs w-full">
          <span className="font-label text-label-md text-on-surface">Nomor referensi</span>
          <input
            type="text"
            placeholder="Kosongkan jika tidak ada di bukti"
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
            className="w-full px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-md focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs w-full">
          <span className="font-label text-label-md text-on-surface">Nama penerima di bukti</span>
          <input
            type="text"
            placeholder="JUARA THRIFT"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            className="w-full px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
          />
        </label>

        {errorMsg && (
          <div
            role="alert"
            className="p-gutter-sm rounded-DEFAULT bg-error-container text-on-error-container font-label text-label-sm"
          >
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm">
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-md rounded-DEFAULT bg-surface-container-high text-error border border-neutral-20 font-label text-label-md hover:bg-surface-container-highest transition-colors duration-state-change"
          >
            <span>Batalkan</span>
          </button>
          <button
            type="button"
            onClick={handleApprove}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-md rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors duration-state-change"
          >
            <span>Setujui Siap</span>
          </button>
        </div>
      </section>

      {/* Remaining Queue Preview */}
      {queue.length > 1 && (
        <section aria-labelledby="section-antrean-lain" className="flex flex-col gap-gutter-sm">
          <h2 id="section-antrean-lain" className="font-label text-label-md text-neutral-70">
            Antrean lainnya
          </h2>
          <div className="flex flex-col gap-gutter-sm">
            {queue.map((item, idx) => {
              if (idx === safeIndex) return null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className="text-left flex flex-col gap-gutter-xs p-gutter-md rounded-md bg-surface-container-low border border-neutral-20 hover:bg-surface-container transition-colors duration-state-change"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-title text-title-md text-on-surface">
                      {item.buyerName}
                    </span>
                    <span className="font-label text-label-sm text-warning truncate max-w-[180px]">
                      {item.flagReason}
                    </span>
                  </div>
                  <span className="font-label text-label-sm text-neutral-70">
                    {item.pairCount} pasang · {item.ocr.sourceBank || 'Bank -'} ·{' '}
                    {formatTimeWIB(item.createdAt)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Zoom Modal */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Perbesar bukti transfer"
          className="fixed inset-0 z-50 bg-scrim/90 flex flex-col items-center justify-center p-gutter-lg"
          onClick={() => setZoomOpen(false)}
        >
          <div className="max-w-md w-full flex flex-col gap-gutter-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="font-title text-title-md text-on-surface">{current.buyerName}</span>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <AppImage
              src={current.paymentProof.dataUrl}
              alt={`Bukti ${current.buyerName}`}
              className="w-full max-h-[75vh] object-contain rounded-md bg-surface-container-lowest border border-neutral-20"
            />
          </div>
        </div>
      )}
    </div>
  );
};

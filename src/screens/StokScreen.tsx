import React, { useState } from 'react';
import { Badge } from '../components/Badge';
import { useAppStore } from '../context/AppStore';
import { StockEntryType } from '../types/sales';
import { formatDateTimeWIB } from '../utils/format';

export const StokScreen: React.FC = () => {
  const {
    currentUser,
    stockSummary,
    stockEntries,
    createStockEntry,
    deleteStockEntry,
    setRoute,
    pushToast,
  } = useAppStore();

  const [type, setType] = useState<StockEntryType>('masuk');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (currentUser?.role !== 'admin' && currentUser?.role !== 'atasan') {
    return (
      <div className="p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20 text-center">
        <p className="font-body text-body-md text-neutral-70">
          Halaman ini hanya dapat diakses oleh Admin &amp; Atasan.
        </p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity || 0);
    if (!qty || Number.isNaN(qty)) {
      pushToast('error', 'Jumlah stok harus diisi dan tidak boleh 0.');
      return;
    }

    setSubmitting(true);
    const res = await createStockEntry({
      type,
      quantity: qty,
      note: note.trim() || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      pushToast('error', res.error ?? 'Gagal menyimpan catatan stok.');
      return;
    }

    setQuantity('');
    setNote('');
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setRoute('laporan')}
            aria-label="Kembali ke Laporan"
            className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-surface-container-high text-on-surface hover:bg-surface-container-highest transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <div>
            <h1 className="font-headline text-title-lg text-on-surface leading-tight">
              Stok Barang Global
            </h1>
            <span className="font-label text-label-sm text-neutral-70">
              Otomatis berkurang saat ada penjualan (lintas sesi)
            </span>
          </div>
        </div>
      </div>

      {/* Ringkasan Stok */}
      <section className="grid grid-cols-3 gap-gutter-sm" aria-label="Ringkasan stok global">
        <article className="flex flex-col gap-gutter-xs p-gutter-md rounded-md bg-surface-container-low border border-neutral-20">
          <span className="font-label text-label-sm text-neutral-70">Stok Masuk</span>
          <span className="font-mono text-mono-lg text-on-surface tabular-nums">
            {stockSummary.totalIn}
          </span>
        </article>
        <article className="flex flex-col gap-gutter-xs p-gutter-md rounded-md bg-surface-container-low border border-neutral-20">
          <span className="font-label text-label-sm text-neutral-70">Terjual</span>
          <span className="font-mono text-mono-lg text-primary tabular-nums">
            {stockSummary.totalSoldGlobal}
          </span>
        </article>
        <article className="flex flex-col gap-gutter-xs p-gutter-md rounded-md bg-surface-container-low border border-primary-container">
          <span className="font-label text-label-sm text-primary">Sisa Stok</span>
          <span
            className={`font-mono text-mono-lg font-semibold tabular-nums ${
              stockSummary.remainingStock <= 10 ? 'text-warning' : 'text-success'
            }`}
          >
            {stockSummary.remainingStock}
          </span>
        </article>
      </section>

      {/* Form Tambah / Koreksi Stok */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
      >
        <h2 className="font-title text-title-md text-on-surface">Catat Stok Masuk / Koreksi</h2>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <button
            type="button"
            onClick={() => setType('masuk')}
            className={`py-gutter-sm px-gutter-md rounded-DEFAULT border font-label text-label-md transition-colors ${
              type === 'masuk'
                ? 'bg-primary-container text-on-primary-container border-primary-container'
                : 'bg-surface-container-lowest text-on-surface border-neutral-20'
            }`}
          >
            Stok Masuk (+)
          </button>
          <button
            type="button"
            onClick={() => setType('koreksi')}
            className={`py-gutter-sm px-gutter-md rounded-DEFAULT border font-label text-label-md transition-colors ${
              type === 'koreksi'
                ? 'bg-primary-container text-on-primary-container border-primary-container'
                : 'bg-surface-container-lowest text-on-surface border-neutral-20'
            }`}
          >
            Koreksi (+/-)
          </button>
        </div>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">
            Jumlah (pasang / pcs) <span className="text-error">*</span>
          </span>
          <input
            type="number"
            inputMode={type === 'koreksi' ? 'text' : 'numeric'}
            placeholder={type === 'masuk' ? 'Contoh: 100' : 'Contoh: -2 (rusak) atau 5 (opname)'}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-md tabular-nums placeholder:text-neutral-50 focus:border-primary-container focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-on-surface">Keterangan (opsional)</span>
          <input
            type="text"
            placeholder="Contoh: Buka bal sepatu kulit #5 / Stok opname"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md placeholder:text-neutral-50 focus:border-primary-container focus:outline-none"
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-gutter-md rounded-md bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors disabled:opacity-60"
        >
          {submitting ? 'Menyimpan...' : 'Simpan Catatan Stok'}
        </button>
      </form>

      {/* Riwayat Mutasi Stok */}
      <section aria-label="Riwayat stok masuk dan koreksi" className="flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-md text-on-surface">
          Riwayat Stok Masuk &amp; Koreksi ({stockEntries.length})
        </h2>

        {stockEntries.length === 0 ? (
          <div className="p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20 text-center font-body text-body-md text-neutral-70">
            Belum ada catatan stok masuk.
          </div>
        ) : (
          stockEntries.map((entry) => (
            <article
              key={entry.id}
              className="flex items-center justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20"
            >
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <div className="flex items-center gap-gutter-xs">
                  <Badge variant={entry.type === 'masuk' ? 'success' : 'warning'}>
                    {entry.type === 'masuk' ? 'Stok Masuk' : 'Koreksi'}
                  </Badge>
                  <span className="font-label text-label-sm text-neutral-70">
                    {formatDateTimeWIB(entry.createdAt)} · {entry.createdByName}
                  </span>
                </div>
                {entry.note && (
                  <p className="font-body text-body-md text-on-surface">{entry.note}</p>
                )}
              </div>

              <div className="flex items-center gap-gutter-sm shrink-0">
                <span
                  className={`font-mono text-mono-md font-semibold tabular-nums ${
                    entry.quantity >= 0 ? 'text-success' : 'text-error'
                  }`}
                >
                  {entry.quantity > 0 ? `+${entry.quantity}` : entry.quantity} psg
                </span>
                <button
                  type="button"
                  onClick={() => void deleteStockEntry(entry.id)}
                  className="px-gutter-xs py-gutter-xs rounded-DEFAULT bg-surface-container-high text-error border border-neutral-20 font-label text-label-sm"
                >
                  Hapus
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
};

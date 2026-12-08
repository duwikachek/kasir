import React, { useMemo, useRef, useState } from 'react';
import { AppImage } from '../components/AppImage';
import { Badge } from '../components/Badge';
import { useAppStore } from '../context/AppStore';
import { useModalBackHandler } from '../hooks/useModalBackHandler';
import { Expense, ImageAttachment } from '../types/sales';
import { computeFileFingerprint } from '../utils/calculations';
import { formatDateTimeWIB, formatRupiah, formatSessionLabel } from '../utils/format';
import { compressImageForUpload } from '../utils/imageCompress';

const EXPENSE_CATEGORIES = [
  'Belanja Stok',
  'Packing & Lakban',
  'Operasional',
  'Gaji / Upah',
  'Ongkir / Ekspedisi',
  'Lainnya',
] as const;

export const PengeluaranScreen: React.FC = () => {
  const {
    currentUser,
    sessions,
    expenses,
    totalExpenses,
    summary,
    createExpense,
    deleteExpense,
    pushToast,
  } = useAppStore();

  const [category, setCategory] = useState<string>('Belanja Stok');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [proof, setProof] = useState<ImageAttachment | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<string>('Semua');
  const [previewExp, setPreviewExp] = useState<Expense | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useModalBackHandler(Boolean(previewExp), () => setPreviewExp(null));

  if (currentUser?.role !== 'admin' && currentUser?.role !== 'atasan') {
    return (
      <div className="p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20 text-center">
        <p className="font-body text-body-md text-neutral-70">
          Halaman ini hanya dapat diakses oleh Admin &amp; Atasan.
        </p>
      </div>
    );
  }

  const netProfit = summary.shoeSales - totalExpenses;

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (filterCat !== 'Semua' && e.category !== filterCat) return false;
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.note ?? '').toLowerCase().includes(q) ||
        e.createdByName.toLowerCase().includes(q)
      );
    });
  }, [expenses, filterCat, search]);

  const handleProofFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fingerprint = await computeFileFingerprint(file);
    const dataUrl = await compressImageForUpload(file, 1000, 0.72);
    setProof({
      id: `exp-file-${Date.now()}`,
      name: file.name,
      dataUrl,
      fingerprint,
      createdAt: new Date().toISOString(),
    });
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount || 0);
    if (!description.trim()) {
      pushToast('error', 'Keterangan pengeluaran wajib diisi.');
      return;
    }
    if (!numAmount || numAmount <= 0) {
      pushToast('error', 'Nominal pengeluaran harus lebih dari Rp0.');
      return;
    }

    setSubmitting(true);
    const res = await createExpense({
      category,
      description: description.trim(),
      amount: numAmount,
      note: note.trim() || undefined,
      proof: proof ?? undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      pushToast('error', res.error ?? 'Gagal menyimpan pengeluaran.');
      return;
    }

    setDescription('');
    setAmount('');
    setNote('');
    setProof(null);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <div className="flex items-baseline justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Pengeluaran</h1>
          <Badge variant="primary">Khusus Admin &amp; Atasan</Badge>
        </div>
        <span className="font-mono text-mono-sm text-primary tabular-nums">
          {expenses.length} catatan
        </span>
      </div>

      {/* Ringkasan Pengeluaran & Laba Bersih */}
      <section className="grid grid-cols-2 gap-gutter-md" aria-label="Ringkasan pengeluaran">
        <article className="flex flex-col justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-error/40">
          <span className="font-label text-label-sm text-error">Total pengeluaran</span>
          <span className="font-mono text-mono-lg text-on-surface tabular-nums">
            {formatRupiah(totalExpenses)}
          </span>
        </article>
        <article className="flex flex-col justify-between gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-primary-container">
          <span className="font-label text-label-sm text-primary">Laba bersih (est.)</span>
          <span
            className={`font-mono text-mono-lg tabular-nums ${
              netProfit >= 0 ? 'text-success' : 'text-error'
            }`}
          >
            {formatRupiah(netProfit)}
          </span>
        </article>
      </section>

      {/* Form Catat Pengeluaran */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
      >
        <h2 className="font-title text-title-md text-on-surface">Catat pengeluaran baru</h2>

        <div className="flex flex-wrap gap-gutter-xs">
          {EXPENSE_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-gutter-sm py-gutter-xs rounded-full border font-label text-label-sm transition-colors ${
                  active
                    ? 'bg-primary-container text-on-primary-container border-primary-container'
                    : 'bg-surface-container-lowest text-neutral-80 border-neutral-20 hover:border-outline'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">
            Keterangan <span className="text-error">*</span>
          </span>
          <input
            type="text"
            placeholder="Contoh: Beli lakban 10 roll / Belanja sepatu bal"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md placeholder:text-neutral-50 focus:border-primary-container focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">
            Nominal (Rp) <span className="text-error">*</span>
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="Contoh: 150000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-md tabular-nums placeholder:text-neutral-50 focus:border-primary-container focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-on-surface">Catatan (opsional)</span>
          <input
            type="text"
            placeholder="Catatan tambahan..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-sm placeholder:text-neutral-50 focus:border-primary-container focus:outline-none"
          />
        </label>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleProofFile}
        />

        {proof ? (
          <div className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-neutral-20">
            <span className="font-label text-label-sm text-on-surface truncate">{proof.name}</span>
            <button
              type="button"
              onClick={() => setProof(null)}
              className="font-label text-label-sm text-error hover:underline shrink-0"
            >
              Hapus
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-gutter-xs py-gutter-sm px-gutter-md rounded-DEFAULT bg-surface-container-lowest border border-dashed border-outline text-primary font-label text-label-sm hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              receipt
            </span>
            <span>Unggah foto nota / struk (opsional)</span>
          </button>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-gutter-md rounded-md bg-primary-container text-on-primary-container font-label text-label-md hover:bg-primary transition-colors disabled:opacity-60"
        >
          {submitting ? 'Menyimpan...' : 'Simpan Pengeluaran'}
        </button>
      </form>

      {/* Filter & Pencarian Daftar Pengeluaran */}
      <div className="flex flex-col gap-gutter-sm">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari keterangan atau penginput..."
          className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md placeholder:text-neutral-50 focus:border-primary-container focus:outline-none"
        />

        <div className="flex gap-gutter-xs overflow-x-auto pb-gutter-xs">
          {['Semua', ...EXPENSE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`px-gutter-sm py-gutter-xs rounded-full border font-label text-label-sm shrink-0 ${
                filterCat === cat
                  ? 'bg-primary-container text-on-primary-container border-primary-container'
                  : 'bg-surface-container-low text-neutral-70 border-neutral-20'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Pengeluaran */}
      <section aria-label="Daftar pengeluaran" className="flex flex-col gap-gutter-sm">
        {filteredExpenses.length === 0 ? (
          <div className="p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20 text-center font-body text-body-md text-neutral-70">
            Belum ada catatan pengeluaran pada sesi ini.
          </div>
        ) : (
          filteredExpenses.map((exp) => (
            <article
              key={exp.id}
              className="flex flex-col gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20"
            >
              <div className="flex items-start justify-between gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <Badge variant="neutral">{formatSessionLabel(exp.sessionId, sessions)}</Badge>
                    <Badge variant="warning">{exp.category}</Badge>
                  </div>
                  <h3 className="font-title text-title-md text-on-surface">{exp.description}</h3>
                  <span className="font-label text-label-sm text-neutral-70">
                    {formatDateTimeWIB(exp.createdAt)} · {exp.createdByName}
                  </span>
                  {exp.note && (
                    <p className="font-label text-label-sm text-neutral-80">Catatan: {exp.note}</p>
                  )}
                </div>
                <span className="font-mono text-mono-md text-error font-semibold tabular-nums shrink-0">
                  -{formatRupiah(exp.amount)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs border-t border-neutral-20">
                {exp.proof && (
                  <button
                    type="button"
                    onClick={() => setPreviewExp(exp)}
                    className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container-high text-primary border border-neutral-20 font-label text-label-sm"
                  >
                    Lihat Nota
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void deleteExpense(exp.id)}
                  className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container-high text-error border border-neutral-20 font-label text-label-sm"
                >
                  Hapus
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Modal Preview Nota Pengeluaran */}
      {previewExp && previewExp.proof && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bukti nota pengeluaran"
          className="fixed inset-0 z-50 bg-scrim/85 flex items-center justify-center p-gutter-md"
          onClick={() => setPreviewExp(null)}
        >
          <div
            className="max-w-md w-full rounded-lg bg-surface-container-low border border-neutral-20 p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-on-surface">
                {previewExp.description}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewExp(null)}
                className="w-8 h-8 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <AppImage
              src={previewExp.proof.dataUrl}
              alt={previewExp.description}
              className="w-full max-h-96 object-contain rounded-DEFAULT bg-surface-container"
            />
          </div>
        </div>
      )}
    </div>
  );
};

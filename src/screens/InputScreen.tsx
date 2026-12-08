import React, { useEffect, useRef, useState } from 'react';
import { Badge } from '../components/Badge';
import { useAppStore } from '../context/AppStore';
import { ImageAttachment, PaymentType, ShippingType } from '../types/sales';
import { computeFileFingerprint } from '../utils/calculations';
import { formatRupiah } from '../utils/format';
import { compressImageForUpload } from '../utils/imageCompress';
import { parseVoiceInput } from '../utils/voiceCommandParser';

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

async function fileToAttachment(
  file: File,
  preset: 'receipt' | 'shoe' = 'receipt'
): Promise<ImageAttachment> {
  // PRD: sidik file dibuat sebelum kompresi dan tetap disimpan untuk cek ganda
  const fingerprint = await computeFileFingerprint(file);
  const dataUrl =
    preset === 'shoe'
      ? await compressImageForUpload(file, 800, 0.68)
      : await compressImageForUpload(file, 1100, 0.75);
  return {
    id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    dataUrl,
    fingerprint,
    createdAt: new Date().toISOString(),
  };
}

function createSampleReceipt(variant: 'normal' | 'buram'): ImageAttachment {
  const isBuram = variant === 'buram';
  const amountText = isBuram ? 'Rp ???' : 'Rp175.000';
  const ref = isBuram ? '' : `BCA${Math.floor(100000 + Math.random() * 899999)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="420" viewBox="0 0 320 420">
    <rect width="320" height="420" fill="#1B1B1D"/>
    <rect x="20" y="20" width="280" height="380" rx="12" fill="#2A2A2C" stroke="#474649"/>
    <text x="160" y="68" text-anchor="middle" fill="${isBuram ? '#FFB95F' : '#4AE176'}" font-family="sans-serif" font-size="16" font-weight="bold">${
      isBuram ? 'GAMBAR BURAM' : 'TRANSFER BERHASIL'
    }</text>
    <text x="160" y="100" text-anchor="middle" fill="#ADAAAD" font-family="sans-serif" font-size="13">BCA Mobile</text>
    <text x="160" y="150" text-anchor="middle" fill="#E5E1E4" font-family="monospace" font-size="26" font-weight="bold">${amountText}</text>
    <text x="160" y="220" text-anchor="middle" fill="#FFB59A" font-family="monospace" font-size="12">${ref || 'Ref tidak terbaca'}</text>
  </svg>`;
  return {
    id: `sample-pay-${Date.now()}`,
    name: isBuram ? 'BCA_buram_sample.jpg' : 'BCA_175000_sample.jpg',
    dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    fingerprint: `sample-${variant}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
}

function createSampleShoe(): ImageAttachment {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <rect width="240" height="240" fill="#201F21"/>
    <circle cx="120" cy="110" r="64" fill="#FF6B2B" fill-opacity="0.16"/>
    <path d="M55 135 C75 135 88 100 105 95 C120 90 135 112 162 115 C182 117 192 126 192 140 L52 145 Z" fill="#FF6B2B"/>
    <rect x="50" y="143" width="144" height="12" rx="4" fill="#E5E1E4"/>
    <text x="120" y="196" text-anchor="middle" fill="#ADAAAD" font-family="sans-serif" font-size="13" font-weight="600">Thrift Pair</text>
  </svg>`;
  return {
    id: `sample-shoe-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: `sepatu_${Date.now()}.jpg`,
    dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    fingerprint: `sample-shoe-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
}

export const InputScreen: React.FC = () => {
  const { transactions, stockSummary, session, createTransaction, pushToast } = useAppStore();

  const [paymentProof, setPaymentProof] = useState<ImageAttachment | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [pairCount, setPairCount] = useState(1);
  const [shoePhotos, setShoePhotos] = useState<ImageAttachment[]>([]);
  const [shippingType, setShippingType] = useState<ShippingType | null>(null);
  const [shippingIncluded, setShippingIncluded] = useState('');
  const [shippingSeparate, setShippingSeparate] = useState('');
  const [shippingProof, setShippingProof] = useState<ImageAttachment | null>(null);
  const [paymentType, setPaymentType] = useState<PaymentType>('lunas');
  const [agreedTotalAmount, setAgreedTotalAmount] = useState('');
  const [dpAmount, setDpAmount] = useState('');
  const [settlementDueDate, setSettlementDueDate] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [clientRequestId, setClientRequestId] = useState(() => `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

  const paymentInputRef = useRef<HTMLInputElement>(null);
  const paymentCameraInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const shippingProofRef = useRef<HTMLInputElement>(null);
  const noteTextareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const voiceSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handlePaymentFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const attachment = await fileToAttachment(file);
    setPaymentProof(attachment);
    setFormError(null);
    e.target.value = '';
  };

  const handleShoeFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const attachments = await Promise.all(files.map((f) => fileToAttachment(f, 'shoe')));
    setShoePhotos((prev) => [...prev, ...attachments]);
    setFormError(null);
    e.target.value = '';
  };

  const handleShippingProofFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const attachment = await fileToAttachment(file);
    setShippingProof(attachment);
    setFormError(null);
    e.target.value = '';
  };

  const resetForm = () => {
    setPaymentProof(null);
    setBuyerName('');
    setPairCount(1);
    setShoePhotos([]);
    setShippingType(null);
    setShippingIncluded('');
    setShippingSeparate('');
    setShippingProof(null);
    setPaymentType('lunas');
    setAgreedTotalAmount('');
    setDpAmount('');
    setSettlementDueDate('');
    setDiscountAmount('0');
    setNote('');
    setVoiceTranscript('');
    setFormError(null);
    setClientRequestId(`req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  };

  const submitFormValues = async (overrides?: {
    buyerName?: string;
    pairCount?: number;
    shippingType?: ShippingType | null;
    shippingIncluded?: string;
    shippingSeparate?: string;
    note?: string;
  }) => {
    const activeBuyer = (overrides?.buyerName ?? buyerName).trim();
    const activePairs = overrides?.pairCount ?? pairCount;
    const activeShipping = overrides?.shippingType !== undefined ? overrides.shippingType : shippingType;
    const activeShipInc = overrides?.shippingIncluded ?? shippingIncluded;
    const activeShipSep = overrides?.shippingSeparate ?? shippingSeparate;
    const activeNote = (overrides?.note ?? note).trim();

    if (session.status === 'Ditutup') {
      pushToast('warning', 'Sesi sudah ditutup. Transaksi baru akan tercatat sebagai koreksi.');
    }

    if (!paymentProof) {
      setFormError('Bukti pembayaran wajib diunggah (1 gambar).');
      return;
    }
    if (!activeBuyer) {
      setFormError('Nama pembeli wajib diisi.');
      return;
    }
    if (activePairs < 1) {
      setFormError('Jumlah sepatu minimal 1 pasang.');
      return;
    }
    if (shoePhotos.length < 1) {
      setFormError('Foto sepatu terjual wajib minimal 1 foto.');
      return;
    }
    if (!activeShipping) {
      setFormError('Pilih jenis ongkir terlebih dahulu.');
      return;
    }

    const incVal = Number(activeShipInc || 0);
    if (activeShipping === 'termasuk' && incVal <= 0) {
      setFormError('Nilai ongkir termasuk harus lebih dari Rp0.');
      return;
    }

    const sepVal = Number(activeShipSep || 0);
    if (activeShipping === 'terpisah' && shippingProof && sepVal <= 0) {
      setFormError('Nominal ongkir terpisah harus lebih dari Rp0 jika bukti diunggah.');
      return;
    }

    const agreedVal = Number(agreedTotalAmount || 0);
    const dpVal = Number(dpAmount || 0);
    if (paymentType === 'dp' && agreedVal <= 0) {
      setFormError('Total harga kesepakatan wajib diisi (> Rp0) untuk transaksi DP.');
      return;
    }
    if (paymentType === 'dp' && dpVal > agreedVal) {
      setFormError('Nominal DP tidak boleh melebihi total harga kesepakatan.');
      return;
    }

    setSubmitting(true);
    const res = await createTransaction({
      buyerName: activeBuyer,
      pairCount: activePairs,
      shippingType: activeShipping,
      shippingIncludedAmount: activeShipping === 'termasuk' ? incVal : 0,
      shippingSeparateAmount: activeShipping === 'terpisah' ? sepVal : 0,
      discountAmount: Math.max(0, Number(discountAmount || 0)),
      paymentProof,
      shoePhotos,
      shippingProof: activeShipping === 'terpisah' ? shippingProof ?? undefined : undefined,
      paymentType,
      agreedTotalAmount: paymentType === 'dp' ? agreedVal : undefined,
      dpAmount: paymentType === 'dp' && dpVal > 0 ? dpVal : undefined,
      settlementDueDate: paymentType === 'dp' && settlementDueDate ? settlementDueDate : undefined,
      note: activeNote || undefined,
      clientRequestId,
    });
    setSubmitting(false);

    if (!res.ok) {
      // PRD: Jika unggahan gagal, isian tetap ada dan bisa dikirim ulang tanpa membuat transaksi ganda
      setFormError(res.error ?? 'Gagal menyimpan transaksi. Klik Simpan untuk mencoba lagi.');
      return;
    }

    // PRD: Setelah Simpan dan unggahan berhasil, form kosong kembali
    resetForm();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitFormValues();
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      pushToast('error', 'Browser ini belum mendukung fitur input suara.');
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = 'id-ID';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    setVoiceTranscript('');
    setFormError(null);
    setIsListening(true);

    recognition.onresult = (event) => {
      let fullText = '';
      let hasFinal = false;
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        fullText += res[0]?.transcript ?? '';
        if (res.isFinal) hasFinal = true;
      }
      setVoiceTranscript(fullText.trim());

      if (!hasFinal) return;

      const parsed = parseVoiceInput(fullText);
      if (parsed.buyerName) setBuyerName(parsed.buyerName);
      if (parsed.shippingType) setShippingType(parsed.shippingType);
      if (parsed.shippingIncludedAmount !== undefined) {
        setShippingIncluded(String(parsed.shippingIncludedAmount));
      }
      if (parsed.shippingSeparateAmount !== undefined) {
        setShippingSeparate(String(parsed.shippingSeparateAmount));
      }
      if (parsed.pairCount !== undefined) {
        setPairCount(parsed.pairCount);
      }
      if (parsed.noteText) {
        setNote(parsed.noteText);
      }

      setIsListening(false);
      recognition.stop();

      if (parsed.hasNoteKeyword) {
        pushToast('info', 'Input suara berhenti di Note. Lengkapi catatan lalu klik Simpan.');
        setTimeout(() => {
          noteTextareaRef.current?.focus();
          noteTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
        return;
      }

      if (parsed.shouldAutoSave) {
        void submitFormValues({
          buyerName: parsed.buyerName ?? buyerName,
          pairCount: parsed.pairCount ?? pairCount,
          shippingType: parsed.shippingType ?? shippingType,
          shippingIncluded:
            parsed.shippingIncludedAmount !== undefined
              ? String(parsed.shippingIncludedAmount)
              : shippingIncluded,
          shippingSeparate:
            parsed.shippingSeparateAmount !== undefined
              ? String(parsed.shippingSeparateAmount)
              : shippingSeparate,
          note: parsed.noteText ?? note,
        });
      }
    };

    recognition.onerror = (ev) => {
      setIsListening(false);
      if (ev.error !== 'aborted') {
        pushToast('warning', 'Suara tidak tertangkap atau izin mikrofon ditolak.');
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    try {
      recognition.start();
    } catch {
      setIsListening(false);
      pushToast('error', 'Gagal mengaktifkan mikrofon.');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title & Count */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <h1 className="font-headline text-headline-lg text-on-surface">Input penjualan</h1>
        <div className="flex items-center gap-gutter-xs shrink-0">
          <Badge variant={stockSummary.remainingStock <= 10 ? 'warning' : 'neutral'}>
            Sisa stok: {stockSummary.remainingStock} psg
          </Badge>
          <span className="font-mono text-mono-sm text-primary tabular-nums">
            {transactions.length} trx
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg" noValidate>
        {/* 1. Bukti Pembayaran (Wajib, 1 gambar) */}
        <section
          aria-labelledby="section-bukti"
          className="flex flex-col gap-gutter-sm p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 id="section-bukti" className="font-title text-title-md text-on-surface">
              Bukti pembayaran
            </h2>
            <span className="font-label text-label-sm text-primary">Wajib · 1 gambar</span>
          </div>

          <input
            ref={paymentInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePaymentFile}
          />
          <input
            ref={paymentCameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handlePaymentFile}
          />

          {paymentProof ? (
            <div className="flex items-center gap-gutter-md p-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-neutral-20">
              <img
                src={paymentProof.dataUrl}
                alt="Pratinjau bukti transfer bank"
                className="w-16 h-20 object-cover rounded-sm shrink-0 bg-surface-container"
              />
              <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface truncate">
                    {paymentProof.name}
                  </span>
                  <Badge variant="success">Siap unggah</Badge>
                </div>
                <span className="font-label text-label-sm text-neutral-70">
                  OCR membaca otomatis setelah disimpan
                </span>
                <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
                  <button
                    type="button"
                    onClick={() => paymentCameraInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT bg-surface-container-high text-primary border border-neutral-20 font-label text-label-sm hover:bg-surface-container-highest transition-colors duration-state-change"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      photo_camera
                    </span>
                    <span>Foto ulang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => paymentInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT bg-surface-container-high text-on-surface border border-neutral-20 font-label text-label-sm hover:bg-surface-container-highest transition-colors duration-state-change"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      photo_library
                    </span>
                    <span>Ganti galeri</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => paymentCameraInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-gutter-xs py-gutter-lg px-gutter-md rounded-DEFAULT bg-surface-container-lowest border border-dashed border-outline text-primary hover:bg-surface-container transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    photo_camera
                  </span>
                  <span className="font-label text-label-md text-on-surface">Kamera</span>
                  <span className="font-label text-label-sm text-neutral-70">Foto langsung</span>
                </button>
                <button
                  type="button"
                  onClick={() => paymentInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-gutter-xs py-gutter-lg px-gutter-md rounded-DEFAULT bg-surface-container-lowest border border-dashed border-neutral-30 text-neutral-70 hover:bg-surface-container hover:text-on-surface transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    photo_library
                  </span>
                  <span className="font-label text-label-md text-on-surface">Galeri</span>
                  <span className="font-label text-label-sm text-neutral-70">Screenshot / file</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentProof(createSampleReceipt('normal'));
                    setFormError(null);
                  }}
                  className="py-gutter-xs px-gutter-sm rounded-DEFAULT bg-surface-container text-neutral-80 border border-neutral-20 font-label text-label-sm hover:bg-surface-container-high"
                >
                  + Contoh Bukti Jelas
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentProof(createSampleReceipt('buram'));
                    setFormError(null);
                  }}
                  className="py-gutter-xs px-gutter-sm rounded-DEFAULT bg-surface-container text-warning border border-neutral-20 font-label text-label-sm hover:bg-surface-container-high"
                >
                  + Contoh Bukti Buram
                </button>
              </div>
            </div>
          )}
        </section>

        {/* 2. Foto Sepatu Terjual (Wajib, minimal 1) */}
        <section
          aria-labelledby="section-foto"
          className="flex flex-col gap-gutter-sm p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 id="section-foto" className="font-title text-title-md text-on-surface">
              Foto sepatu terjual
            </h2>
            <span className="font-label text-label-sm text-primary">
              Min. 1 foto ({shoePhotos.length})
            </span>
          </div>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleShoeFiles}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleShoeFiles}
          />

          <div className="grid grid-cols-3 gap-gutter-sm">
            {shoePhotos.map((photo, idx) => (
              <div
                key={photo.id}
                className="relative aspect-square rounded-DEFAULT overflow-hidden bg-surface-container-lowest border border-neutral-20"
              >
                <img
                  src={photo.dataUrl}
                  alt={`Foto sepatu terjual ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setShoePhotos((prev) => prev.filter((p) => p.id !== photo.id))
                  }
                  aria-label={`Hapus foto sepatu ${idx + 1}`}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-surface-container-lowest text-on-surface flex items-center justify-center border border-neutral-20 hover:bg-error-container hover:text-on-error-container transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="aspect-square rounded-DEFAULT bg-surface-container-lowest border border-dashed border-outline flex flex-col items-center justify-center gap-gutter-xs text-primary hover:bg-surface-container transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                add_a_photo
              </span>
              <span className="font-label text-label-sm text-on-surface">Kamera</span>
            </button>

            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="aspect-square rounded-DEFAULT bg-surface-container-lowest border border-dashed border-neutral-30 flex flex-col items-center justify-center gap-gutter-xs text-neutral-70 hover:bg-surface-container hover:text-on-surface transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                photo_library
              </span>
              <span className="font-label text-label-sm">Galeri</span>
            </button>

            {shoePhotos.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setShoePhotos((prev) => [...prev, createSampleShoe()]);
                  setFormError(null);
                }}
                className="aspect-square rounded-DEFAULT bg-surface-container border border-neutral-20 flex flex-col items-center justify-center gap-gutter-xs text-neutral-80 hover:bg-surface-container-high transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  auto_awesome
                </span>
                <span className="font-label text-label-sm">Contoh Foto</span>
              </button>
            )}
          </div>
        </section>

        {/* Fitur Input Suara (setelah foto bukti & sepatu) */}
        {voiceSupported && (
          <section
            aria-label="Input suara cepat"
            className="flex flex-col gap-gutter-sm p-gutter-md rounded-md bg-surface-container border border-primary/30"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <span className="font-label text-label-md text-on-surface">
                  Input Cepat Pakai Suara
                </span>
                <span className="font-label text-label-sm text-neutral-70">
                  Ucap: &ldquo;Joko tanpa ongkir simpan&rdquo; / &ldquo;5 sepatu simpan&rdquo; / &ldquo;note&rdquo;
                </span>
              </div>
              <button
                type="button"
                onClick={toggleVoiceInput}
                disabled={submitting}
                className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT font-label text-label-md shrink-0 transition-colors ${
                  isListening
                    ? 'bg-error-container text-on-error-container animate-pulse'
                    : 'bg-primary-container text-on-primary-container hover:bg-primary'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {isListening ? 'mic_off' : 'mic'}
                </span>
                <span>{isListening ? 'Mendengarkan...' : 'Suara'}</span>
              </button>
            </div>
            {voiceTranscript && (
              <p className="font-mono text-mono-sm text-primary bg-surface-container-lowest px-gutter-sm py-gutter-xs rounded-DEFAULT border border-neutral-20">
                &ldquo;{voiceTranscript}&rdquo;
              </p>
            )}
          </section>
        )}

        {/* 3. Nama Pembeli */}
        <section
          aria-labelledby="section-pembeli"
          className="flex flex-col gap-gutter-sm p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
        >
          <h2 id="section-pembeli" className="sr-only">
            Nama pembeli
          </h2>

          <label className="flex flex-col gap-gutter-xs w-full">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Nama pembeli</span>
              <span className="font-label text-label-sm text-primary">Wajib</span>
            </div>
            <input
              type="text"
              placeholder="Ketik nama pembeli"
              value={buyerName}
              onChange={(e) => {
                setBuyerName(e.target.value);
                setFormError(null);
              }}
              aria-describedby="buyer-name-hint"
              className="w-full px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md placeholder:text-neutral-50 focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none transition-colors duration-state-change"
            />
            <span id="buyer-name-hint" className="font-label text-label-sm text-neutral-70">
              Terpisah dari nama pengirim di bukti transfer
            </span>
          </label>
        </section>

        {/* 4. Jenis Ongkir (Wajib, tidak ada pilihan awal sesuai PRD) */}
        <section
          aria-labelledby="section-ongkir"
          className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 id="section-ongkir" className="font-title text-title-md text-on-surface">
              Jenis ongkir
            </h2>
            <span className="font-label text-label-sm text-primary">Wajib dipilih</span>
          </div>

          <div
            role="radiogroup"
            aria-label="Jenis ongkir"
            className="grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded-md bg-surface-container-lowest border border-neutral-20"
          >
            {(
              [
                { value: 'termasuk', label: 'Termasuk' },
                { value: 'terpisah', label: 'Terpisah' },
                { value: 'tanpa', label: 'Tanpa ongkir' },
              ] as const
            ).map((opt) => {
              const active = shippingType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setShippingType(opt.value);
                    setFormError(null);
                  }}
                  className={`py-gutter-sm px-gutter-xs rounded-DEFAULT font-label text-label-md text-center transition-colors duration-state-change ${
                    active
                      ? 'bg-primary-container text-on-primary-container'
                      : 'text-neutral-70 hover:text-on-surface'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {shippingType === 'termasuk' && (
            <label className="flex flex-col gap-gutter-xs w-full pt-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Nilai ongkir termasuk (Rp)
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="Contoh: 15000"
                value={shippingIncluded}
                onChange={(e) => {
                  setShippingIncluded(e.target.value);
                  setFormError(null);
                }}
                className="w-full px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-md tabular-nums placeholder:text-neutral-50 focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
              />
              <span className="font-label text-label-sm text-neutral-70">
                Bagian ongkir di dalam bukti pembayaran (&gt; Rp0)
              </span>
            </label>
          )}

          {shippingType === 'terpisah' && (
            <div className="flex flex-col gap-gutter-md pt-gutter-xs">
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-on-surface">
                  Nominal ongkir terpisah (Rp)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="Contoh: 20000 (kosongkan jika menyusul)"
                  value={shippingSeparate}
                  onChange={(e) => {
                    setShippingSeparate(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-md tabular-nums placeholder:text-neutral-50 focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
                />
              </label>

              <input
                ref={shippingProofRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleShippingProofFile}
              />

              {shippingProof ? (
                <div className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-neutral-20">
                  <span className="font-label text-label-sm text-on-surface truncate">
                    {shippingProof.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShippingProof(null)}
                    className="font-label text-label-sm text-error hover:underline shrink-0"
                  >
                    Hapus
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => shippingProofRef.current?.click()}
                  className="flex items-center justify-center gap-gutter-sm py-gutter-md px-gutter-lg rounded-DEFAULT bg-surface-container-lowest border border-dashed border-outline text-primary font-label text-label-md hover:bg-surface-container transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    upload_file
                  </span>
                  <span>Unggah bukti ongkir (boleh menyusul)</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* 5. Jumlah Sepatu (pasang) */}
        <section
          aria-labelledby="section-jumlah-sepatu"
          className="flex items-center justify-between gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
        >
          <div className="flex flex-col gap-gutter-xs">
            <h2 id="section-jumlah-sepatu" className="font-label text-label-md text-on-surface">
              Jumlah sepatu
            </h2>
            <span className="font-label text-label-sm text-neutral-70">
              Satuan pasang · Minimal 1
            </span>
          </div>
          <div className="flex items-center gap-gutter-sm bg-surface-container-lowest p-gutter-xs rounded-md border border-neutral-20">
            <button
              type="button"
              onClick={() => setPairCount((c) => Math.max(1, c - 1))}
              aria-label="Kurangi jumlah sepatu"
              className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-surface-container-high text-on-surface hover:bg-surface-container-highest focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                remove
              </span>
            </button>
            <span className="font-mono text-mono-lg text-on-surface w-8 text-center tabular-nums">
              {pairCount}
            </span>
            <button
              type="button"
              onClick={() => setPairCount((c) => c + 1)}
              aria-label="Tambah jumlah sepatu"
              className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-surface-container-high text-on-surface hover:bg-surface-container-highest focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add
              </span>
            </button>
          </div>
        </section>

        {/* 6. Status Pembayaran: Lunas vs DP (Uang Muka) */}
        <section
          aria-labelledby="section-pembayaran-dp"
          className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 id="section-pembayaran-dp" className="font-title text-title-md text-on-surface">
              Status pembayaran
            </h2>
            <Badge variant={paymentType === 'dp' ? 'warning' : 'success'}>
              {paymentType === 'dp' ? 'DP / Belum Lunas' : 'Lunas'}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                setPaymentType('lunas');
                setFormError(null);
              }}
              className={`py-gutter-sm px-gutter-md rounded-DEFAULT border font-label text-label-md transition-colors ${
                paymentType === 'lunas'
                  ? 'bg-primary-container text-on-primary-container border-primary-container'
                  : 'bg-surface-container-lowest text-on-surface border-neutral-20 hover:border-outline'
              }`}
            >
              Bayar Lunas
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentType('dp');
                setFormError(null);
              }}
              className={`py-gutter-sm px-gutter-md rounded-DEFAULT border font-label text-label-md transition-colors ${
                paymentType === 'dp'
                  ? 'bg-primary-container text-on-primary-container border-primary-container'
                  : 'bg-surface-container-lowest text-on-surface border-neutral-20 hover:border-outline'
              }`}
            >
              DP (Uang Muka)
            </button>
          </div>

          {paymentType === 'dp' && (
            <div className="flex flex-col gap-gutter-md pt-gutter-xs">
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-on-surface">
                  Total harga kesepakatan (Rp) <span className="text-error">*</span>
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder="Contoh: 500000"
                  value={agreedTotalAmount}
                  onChange={(e) => {
                    setAgreedTotalAmount(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-md tabular-nums placeholder:text-neutral-50 focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-sm text-on-surface">
                    Nominal DP (opsional)
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder="Otomatis dari OCR"
                    value={dpAmount}
                    onChange={(e) => {
                      setDpAmount(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-sm tabular-nums placeholder:text-neutral-50 focus:border-primary-container focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-sm text-on-surface">
                    Jatuh tempo (opsional)
                  </span>
                  <input
                    type="date"
                    value={settlementDueDate}
                    onChange={(e) => setSettlementDueDate(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-sm focus:border-primary-container focus:outline-none"
                  />
                </label>
              </div>

              {Number(agreedTotalAmount || 0) > 0 && (
                <div className="flex items-center justify-between px-gutter-md py-gutter-sm rounded-DEFAULT bg-warning/10 border border-warning/30">
                  <span className="font-label text-label-sm text-warning">
                    {Number(dpAmount || 0) > 0 ? 'Estimasi sisa tagihan:' : 'Paket ditahan (Hold) hingga lunas'}
                  </span>
                  {Number(dpAmount || 0) > 0 && (
                    <span className="font-mono text-mono-sm text-warning font-semibold tabular-nums">
                      {formatRupiah(Math.max(0, Number(agreedTotalAmount || 0) - Number(dpAmount || 0)))}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 5. Potongan Harga (Opsional, awal Rp0) */}
        <section
          aria-labelledby="section-potongan"
          className="flex flex-col gap-gutter-sm p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
        >
          <h2 id="section-potongan" className="sr-only">
            Potongan harga
          </h2>
          <label className="flex flex-col gap-gutter-xs w-full">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Potongan harga</span>
              <span className="font-label text-label-sm text-neutral-70">Opsional</span>
            </div>
            <div className="relative flex items-center">
              <span className="absolute left-gutter-lg font-mono text-mono-md text-neutral-70 pointer-events-none">
                Rp
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                aria-describedby="discount-hint"
                className="w-full pl-12 pr-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-md tabular-nums focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
              />
            </div>
            <span id="discount-hint" className="font-label text-label-sm text-neutral-70">
              Hanya dicatat jika nominal transfer sudah dipotong
            </span>
          </label>
        </section>

        {/* 8. Note / Catatan Khusus (Opsional, paling bawah) */}
        <section
          aria-labelledby="section-note"
          className="flex flex-col gap-gutter-sm p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
        >
          <h2 id="section-note" className="sr-only">
            Note atau catatan khusus
          </h2>
          <label className="flex flex-col gap-gutter-xs w-full">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Note / Catatan</span>
              <span className="font-label text-label-sm text-neutral-70">Opsional</span>
            </div>
            <textarea
              ref={noteTextareaRef}
              rows={2}
              placeholder="Catatan khusus untuk admin, bagian packing, atau karyawan lain..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md placeholder:text-neutral-50 focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none"
            />
          </label>
        </section>

        {formError && (
          <div
            role="alert"
            className="flex items-center gap-gutter-sm p-gutter-md rounded-md bg-error-container text-on-error-container font-label text-label-md"
          >
            <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
              error
            </span>
            <span>{formError}</span>
          </div>
        )}

        {/* Primary Action: Simpan Transaksi */}
        <div className="flex flex-col gap-gutter-sm">
          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-lg rounded-md bg-primary-container text-on-primary-container font-label text-label-lg hover:bg-primary active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-all duration-state-change disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              check_circle
            </span>
            <span>{submitting ? 'Mengunggah & Menyimpan...' : 'Simpan Transaksi'}</span>
          </button>
          <p className="font-label text-label-sm text-neutral-70 text-center">
            Form akan dikosongkan otomatis setelah tersimpan &amp; OCR berjalan di latar belakang.
          </p>
        </div>
      </form>
    </div>
  );
};

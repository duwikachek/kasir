import { ReceiptOcrData } from '../types/sales';

/**
 * Parses raw OCR text from Indonesian bank & e-wallet transfer receipts.
 * Strictly adheres to PRD rule: missing fields are left empty/null — never guessed.
 */
export function parseIndonesianReceiptText(rawText: string, fileName = ''): ReceiptOcrData {
  const text = rawText.replace(/\r/g, '\n');
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const lower = text.toLowerCase();

  return {
    nominal: extractNominal(lines, lower),
    transferDateTime: extractDateTime(text),
    senderName: extractLabeledValue(lines, [
      'pengirim',
      'dari rekening',
      'sumber dana',
      'dari',
    ]),
    recipientName: extractRecipient(lines),
    sourceBank: detectBank(lower, fileName.toLowerCase()),
    destBank: extractDestBank(lower),
    referenceNumber: extractReferenceNumber(lines, text),
    transferStatusText: extractStatus(lower),
  };
}

function detectBank(lowerText: string, lowerFileName: string): string {
  const combined = `${lowerText}\n${lowerFileName}`;
  if (combined.includes('seabank')) return 'SeaBank';
  if (combined.includes('livin') || combined.includes('mandiri')) return 'Mandiri';
  if (combined.includes('brimo') || /\bbri\b/.test(combined)) return 'BRI';
  if (combined.includes('wondr') || /\bbni\b/.test(combined)) return 'BNI';
  if (combined.includes('mybca') || combined.includes('m-bca') || /\bbca\b/.test(combined)) {
    return 'BCA';
  }
  if (combined.includes('gopay')) return 'GoPay';
  if (combined.includes('dana')) return 'DANA';
  if (combined.includes('ovo')) return 'OVO';
  if (combined.includes('shopeepay')) return 'ShopeePay';
  if (combined.includes('qris')) return 'QRIS';
  if (combined.includes('bsi')) return 'BSI';
  if (combined.includes('cimb')) return 'CIMB';
  if (combined.includes('permata')) return 'Permata';
  if (combined.includes('jago')) return 'Bank Jago';
  return '';
}

function extractDestBank(lowerText: string): string {
  if (lowerText.includes('ke bca') || lowerText.includes('bank tujuan bca')) return 'BCA';
  if (lowerText.includes('ke mandiri')) return 'Mandiri';
  if (lowerText.includes('ke bri')) return 'BRI';
  if (lowerText.includes('ke bni')) return 'BNI';
  return '';
}

function parseRupiahNumber(raw: string): number | null {
  // Handle formats like "150.000,00", "150,000.00", "150.000", "150000"
  let cleaned = raw.replace(/\s+/g, '');
  // Strip trailing ,00 or .00 cents
  cleaned = cleaned.replace(/[.,]00$/, '');
  // Remove thousand separators (. or ,)
  const digits = cleaned.replace(/[.,]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const val = parseInt(digits, 10);
  // Ignore implausibly tiny (< 1000) or huge (> 100.000.000) numbers
  if (val < 1000 || val > 100000000) return null;
  return val;
}

function extractNominal(lines: string[], lowerText: string): number | null {
  // 1. Prioritize lines explicitly labeled Total / Nominal / Jumlah Transfer
  const priorityKeywords = [
    'total transaksi',
    'total bayar',
    'total pembayaran',
    'nominal transfer',
    'jumlah transfer',
    'nominal',
    'jumlah',
    'total',
  ];

  for (const kw of priorityKeywords) {
    for (const line of lines) {
      const l = line.toLowerCase();
      if (!l.includes(kw)) continue;
      if (l.includes('biaya admin') || l.includes('admin')) continue;
      const match = line.match(/(?:rp|idr)?\s*([\d.,]{4,15})/i);
      if (match) {
        const parsed = parseRupiahNumber(match[1]);
        if (parsed !== null) return parsed;
      }
    }
  }

  // 2. Fallback: look for any clear "Rp 150.000" or "IDR 150,000" pattern
  const currencyMatches = lowerText.matchAll(/(?:rp|idr)\.?\s*([\d.,]{4,15})/gi);
  const candidates: number[] = [];
  for (const m of currencyMatches) {
    const parsed = parseRupiahNumber(m[1]);
    if (parsed !== null) candidates.push(parsed);
  }
  if (candidates.length > 0) {
    // Largest amount is usually the main transfer (larger than admin fee like Rp2.500 / Rp6.500)
    return Math.max(...candidates);
  }

  return null;
}

function extractDateTime(text: string): string {
  // Match DD/MM/YYYY HH:mm or DD-MM-YYYY HH:mm
  const numericDt = text.match(
    /(\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)/
  );
  if (numericDt) {
    return numericDt[1].replace(/\./g, ':');
  }

  // Match "29 Nov 2026 14:22" or "29 November 2026, 14:22"
  const monthDt = text.match(
    /(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|Mei|May|Jun|Jul|Agu|Aug|Sep|Okt|Oct|Nov|Des|Dec)[a-z]*\s+\d{2,4}(?:[,\s]+\d{1,2}[:.]\d{2})?)/i
  );
  if (monthDt) {
    return monthDt[1];
  }

  return '';
}

function extractLabeledValue(lines: string[], labels: string[]): string {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lower = line.toLowerCase();
    for (const label of labels) {
      if (lower.startsWith(label) || lower.includes(`${label}:`) || lower.includes(`${label} `)) {
        // Check same line after colon or label
        const colonIdx = line.indexOf(':');
        if (colonIdx !== -1 && line.slice(colonIdx + 1).trim()) {
          return line.slice(colonIdx + 1).trim();
        }
        // Check next line if current line is just the label
        if (lower === label && i + 1 < lines.length) {
          return lines[i + 1].trim();
        }
      }
    }
  }
  return '';
}

function extractRecipient(lines: string[]): string {
  const val = extractLabeledValue(lines, [
    'nama penerima',
    'penerima',
    'rekening tujuan',
    'tujuan',
    'kepada',
  ]);
  if (val) return val;

  // Check if store name appears directly in receipt text
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes('juara thrift') || lower.includes('sari')) {
      return line;
    }
  }
  return '';
}

function extractReferenceNumber(lines: string[], text: string): string {
  const labeled = extractLabeledValue(lines, [
    'no. referensi',
    'no referensi',
    'nomor referensi',
    'no. ref',
    'no ref',
    'id transaksi',
    'ref id',
    'rrn',
    'referensi',
  ]);
  if (labeled) {
    const token = labeled.match(/[A-Za-z0-9\-]{6,32}/);
    if (token) return token[0];
  }

  const inlineMatch = text.match(/(?:ref|referensi|rrn|trx)\s*[:#.]?\s*([A-Z0-9\-]{6,28})/i);
  if (inlineMatch) return inlineMatch[1];

  return '';
}

function extractStatus(lowerText: string): string {
  if (
    lowerText.includes('transfer berhasil') ||
    lowerText.includes('transaksi berhasil') ||
    lowerText.includes('pembayaran berhasil') ||
    lowerText.includes('berhasil')
  ) {
    return 'Berhasil';
  }
  if (lowerText.includes('sukses')) return 'Sukses';
  if (lowerText.includes('selesai')) return 'Selesai';
  if (lowerText.includes('gagal')) return 'Gagal';
  if (lowerText.includes('pending') || lowerText.includes('diproses')) return 'Diproses';
  return '';
}

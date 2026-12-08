import { ShippingType } from '../types/sales';

export interface ParsedVoiceCommand {
  rawText: string;
  buyerName?: string;
  shippingType?: ShippingType;
  shippingIncludedAmount?: number;
  shippingSeparateAmount?: number;
  pairCount?: number;
  noteText?: string;
  hasNoteKeyword: boolean;
  shouldAutoSave: boolean;
}

const WORD_NUMBERS: Record<string, number> = {
  satu: 1,
  se: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
  duabelas: 12,
  'dua belas': 12,
  lima_belas: 15,
  'lima belas': 15,
  'dua puluh': 20,
  'dua lima': 25,
  'tiga puluh': 30,
};

function parseSpokenAmount(raw: string): number | undefined {
  const cleaned = raw.toLowerCase().replace(/\./g, '').replace(/,/g, '').trim();
  const numMatch = cleaned.match(/(\d+)\s*(ribu|rb|k|juta|jt)?/i);
  if (numMatch) {
    let val = Number(numMatch[1]);
    const unit = (numMatch[2] || '').toLowerCase();
    if (unit === 'ribu' || unit === 'rb' || unit === 'k') val *= 1000;
    else if (unit === 'juta' || unit === 'jt') val *= 1000000;
    return val > 0 ? val : undefined;
  }

  for (const [word, num] of Object.entries(WORD_NUMBERS)) {
    if (cleaned.includes(word)) {
      if (cleaned.includes('ribu') || cleaned.includes('rb')) return num * 1000;
      if (cleaned.includes('juta') || cleaned.includes('jt')) return num * 1000000;
      return num;
    }
  }
  return undefined;
}

function parseSpokenPairCount(textLower: string): { count?: number; index: number } {
  // e.g. "5 sepatu", "lima sepatu", "3 pasang"
  const digitMatch = textLower.match(/\b(\d+)\s*(sepatu|pasang)\b/);
  if (digitMatch && digitMatch.index !== undefined) {
    const count = Math.max(1, Number(digitMatch[1]));
    return { count, index: digitMatch.index };
  }

  const wordKeys = Object.keys(WORD_NUMBERS).join('|');
  const wordRegex = new RegExp(`\\b(${wordKeys})\\s+(sepatu|pasang)\\b`);
  const wordMatch = textLower.match(wordRegex);
  if (wordMatch && wordMatch.index !== undefined) {
    const count = WORD_NUMBERS[wordMatch[1]] ?? 1;
    return { count, index: wordMatch.index };
  }

  return { index: -1 };
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function parseVoiceInput(transcript: string): ParsedVoiceCommand {
  const rawText = transcript.trim();
  const lower = rawText.toLowerCase().replace(/\s+/g, ' ');

  const result: ParsedVoiceCommand = {
    rawText,
    hasNoteKeyword: false,
    shouldAutoSave: false,
  };

  if (!lower) return result;

  // 1. Detect Note / Catatan keyword
  const noteMatch = lower.match(/\b(note|catatan)\b(.*)$/);
  if (noteMatch && noteMatch.index !== undefined) {
    result.hasNoteKeyword = true;
    const afterNote = noteMatch[2]
      .replace(/\b(simpan|save|safe|sef)\b/g, '')
      .trim();
    if (afterNote) {
      result.noteText = afterNote.charAt(0).toUpperCase() + afterNote.slice(1);
    }
  }

  // 2. Detect Save trigger (disabled when Note keyword is used so user can finish & save manually)
  const saveMatch = lower.match(/\b(simpan|save|safe|sef)\b/);
  if (saveMatch && !result.hasNoteKeyword) {
    result.shouldAutoSave = true;
  }

  // 3. Detect Pair Count
  const pairParsed = parseSpokenPairCount(lower);
  if (pairParsed.count !== undefined) {
    result.pairCount = pairParsed.count;
  }

  // 4. Detect Shipping Type & optional amount
  let shippingIdx = -1;
  const tanpaMatch = lower.match(/\btanpa\s+ongkir\b/);
  const termasukMatch = lower.match(/\bongkir\s+termasuk(?:\s+([a-z0-9.\s]+?))?(?=\s+\b(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s+(sepatu|pasang)\b|\s+\b(note|catatan|simpan|save|safe|sef)\b|$)/);
  const terpisahMatch = lower.match(/\bongkir\s+terpisah(?:\s+([a-z0-9.\s]+?))?(?=\s+\b(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s+(sepatu|pasang)\b|\s+\b(note|catatan|simpan|save|sef)\b|$)/);

  if (tanpaMatch && tanpaMatch.index !== undefined) {
    result.shippingType = 'tanpa';
    shippingIdx = tanpaMatch.index;
  } else if (termasukMatch && termasukMatch.index !== undefined) {
    result.shippingType = 'termasuk';
    shippingIdx = termasukMatch.index;
    if (termasukMatch[1]) {
      result.shippingIncludedAmount = parseSpokenAmount(termasukMatch[1]);
    }
  } else if (terpisahMatch && terpisahMatch.index !== undefined) {
    result.shippingType = 'terpisah';
    shippingIdx = terpisahMatch.index;
    if (terpisahMatch[1]) {
      result.shippingSeparateAmount = parseSpokenAmount(terpisahMatch[1]);
    }
  }

  // 5. Extract Buyer Name = everything before the earliest command keyword
  const candidateIndices = [
    shippingIdx,
    pairParsed.index,
    noteMatch?.index ?? -1,
    saveMatch?.index ?? -1,
  ].filter((idx) => idx >= 0);

  const cutIndex = candidateIndices.length > 0 ? Math.min(...candidateIndices) : lower.length;
  const rawBuyer = lower
    .slice(0, cutIndex)
    .replace(/\b(pembeli|nama|atas nama)\b/g, '')
    .trim();

  if (rawBuyer) {
    result.buyerName = toTitleCase(rawBuyer);
  }

  return result;
}

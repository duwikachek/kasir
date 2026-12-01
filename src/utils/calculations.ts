import { ReportSummary, Transaction, UserAccount } from '../types/sales';

/**
 * Computes the PRD-compliant report summary for a list of transactions.
 * Only transactions with dataStatus === 'Siap' are included in sales totals.
 * Separate shipping is included only when shippingStatus === 'Lengkap'.
 */
export function calculateReportSummary(
  transactions: Transaction[],
  accounts: UserAccount[]
): ReportSummary {
  const ready = transactions.filter((t) => t.dataStatus === 'Siap');
  const pendingCheckCount = transactions.filter(
    (t) => t.dataStatus === 'Perlu dicek'
  ).length;
  const processingCount = transactions.filter(
    (t) => t.dataStatus === 'Diproses'
  ).length;
  const cancelledCount = transactions.filter(
    (t) => t.dataStatus === 'Dibatalkan'
  ).length;

  const uncheckedFundsCount = ready.filter(
    (t) =>
      t.fundsStatus === 'Belum dicek' ||
      (t.shippingType === 'terpisah' &&
        t.shippingStatus === 'Lengkap' &&
        t.shippingFundsStatus === 'Belum dicek')
  ).length;

  const pendingShippingCount = ready.filter(
    (t) =>
      t.shippingType === 'terpisah' &&
      (t.shippingStatus === 'Ongkir menyusul' || t.shippingStatus === 'Perlu dicek')
  ).length;

  const pendingDpTransactions = transactions.filter(
    (t) => t.dataStatus !== 'Dibatalkan' && t.paymentType === 'dp' && !t.settlementProof
  );
  const pendingDpCount = pendingDpTransactions.length;
  const totalPendingDpBalance = pendingDpTransactions.reduce((sum, t) => {
    const paidDp = t.ocr.nominal ?? t.dpAmount ?? 0;
    const balance = Math.max(0, (t.agreedTotalAmount ?? 0) - paidDp);
    return sum + balance;
  }, 0);

  let totalPairs = 0;
  let totalPaymentProof = 0;
  let totalIncludedShipping = 0;
  let totalSeparateShipping = 0;
  let totalDiscount = 0;

  const operatorMap = new Map<
    string,
    {
      operatorId: string;
      operatorName: string;
      role: UserAccount['role'];
      transactionCount: number;
      pairCount: number;
    }
  >();

  for (const t of ready) {
    const nominal = Number(t.ocr.nominal ?? t.dpAmount ?? 0) || 0;
    const settlementPaid = t.settlementProof ? Number(t.settlementAmount ?? 0) || 0 : 0;
    totalPairs += Number(t.pairCount || 0) || 0;
    totalPaymentProof += nominal + settlementPaid;
    totalDiscount += Number(t.discountAmount || 0) || 0;

    if (t.shippingType === 'termasuk') {
      totalIncludedShipping += Number(t.shippingIncludedAmount || 0) || 0;
    } else if (
      t.shippingType === 'terpisah' &&
      t.shippingStatus === 'Lengkap'
    ) {
      totalSeparateShipping += Number(t.shippingSeparateAmount || 0) || 0;
    }

    const existing = operatorMap.get(t.operatorId);
    if (existing) {
      existing.transactionCount += 1;
      existing.pairCount += t.pairCount;
    } else {
      const account = accounts.find((a) => a.id === t.operatorId);
      operatorMap.set(t.operatorId, {
        operatorId: t.operatorId,
        operatorName: t.operatorName,
        role: account?.role ?? 'penginput',
        transactionCount: 1,
        pairCount: t.pairCount,
      });
    }
  }

  const totalReceived = totalPaymentProof + totalSeparateShipping;
  const totalShipping = totalIncludedShipping + totalSeparateShipping;
  const shoeSales = totalPaymentProof - totalIncludedShipping;
  const averagePricePerPair = totalPairs > 0 ? shoeSales / totalPairs : null;

  return {
    readyTransactionCount: ready.length,
    pendingCheckCount,
    processingCount,
    cancelledCount,
    uncheckedFundsCount,
    pendingShippingCount,
    pendingDpCount,
    totalPendingDpBalance,
    totalPairs,
    totalReceived,
    totalShipping,
    shoeSales,
    averagePricePerPair,
    totalDiscount,
    operatorBreakdown: Array.from(operatorMap.values()),
  };
}

/**
 * Validates OCR-extracted data and duplicate checks per PRD Section 3 ("Aturan sistem").
 * Returns null if valid for 'Siap', or a clear Indonesian reason string for 'Perlu dicek'.
 */
export function evaluateTransactionRules(
  candidate: {
    id?: string;
    paymentFingerprint: string;
    referenceNumber: string;
    nominal: number | null;
    transferDateTime: string;
    recipientName: string;
    transferStatusText: string;
    shippingType: Transaction['shippingType'];
    shippingIncludedAmount: number;
  },
  existingTransactions: Transaction[]
): string | null {
  const activeOthers = existingTransactions.filter(
    (t) => t.id !== candidate.id && t.dataStatus !== 'Dibatalkan'
  );

  // 1. Duplicate file fingerprint
  const dupFile = activeOthers.find(
    (t) =>
      t.paymentProof.fingerprint === candidate.paymentFingerprint ||
      t.shippingProof?.fingerprint === candidate.paymentFingerprint
  );
  if (dupFile) {
    return `File bukti ganda (sudah dipakai di ${dupFile.buyerName})`;
  }

  // 2. Duplicate reference number
  const ref = candidate.referenceNumber.trim().toUpperCase();
  if (ref) {
    const dupRef = activeOthers.find(
      (t) =>
        t.ocr.referenceNumber.trim().toUpperCase() === ref ||
        t.shippingOcr?.referenceNumber.trim().toUpperCase() === ref
    );
    if (dupRef) {
      return `Nomor referensi ${ref} sudah pernah dipakai (${dupRef.buyerName})`;
    }
  }

  // 3. Missing or invalid nominal / date / recipient
  if (candidate.nominal === null || candidate.nominal <= 0) {
    return 'Nominal transfer tidak terbaca OCR';
  }
  if (!candidate.transferDateTime.trim()) {
    return 'Tanggal & jam transfer tidak terbaca';
  }
  if (!candidate.recipientName.trim()) {
    return 'Nama penerima tidak terbaca';
  }

  // 4. Recipient mismatch check (store account owner: Juara Thrift / Sari)
  const recipientLower = candidate.recipientName.toLowerCase();
  if (
    !recipientLower.includes('juara') &&
    !recipientLower.includes('sari') &&
    !recipientLower.includes('thrift')
  ) {
    return `Penerima "${candidate.recipientName}" tidak cocok dengan rekening toko`;
  }

  // 5. Transfer status must indicate success
  const statusLower = candidate.transferStatusText.toLowerCase();
  if (
    statusLower &&
    !statusLower.includes('berhasil') &&
    !statusLower.includes('sukses') &&
    !statusLower.includes('selesai')
  ) {
    return `Status transfer "${candidate.transferStatusText}" belum menunjukkan berhasil`;
  }

  // 6. Included shipping cannot exceed total nominal
  if (
    candidate.shippingType === 'termasuk' &&
    candidate.shippingIncludedAmount > candidate.nominal
  ) {
    return 'Ongkir termasuk melebihi nominal transfer';
  }

  return null;
}

export async function computeFileFingerprint(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return `${file.name}-${file.size}-${file.lastModified}`;
  }
}

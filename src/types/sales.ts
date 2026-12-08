export type UserRole = 'admin' | 'penginput' | 'atasan';

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  pin: string; // 6 digits
  role: UserRole;
  active: boolean;
  failedAttempts?: number;
}

export type ShippingType = 'termasuk' | 'terpisah' | 'tanpa';

export type PaymentType = 'lunas' | 'dp';

export type DataStatus = 'Diproses' | 'Perlu dicek' | 'Siap' | 'Dibatalkan';

export type FundsStatus = 'Belum dicek' | 'Dana sudah masuk';

export type ShippingProofStatus =
  | 'Tidak ada'
  | 'Lengkap'
  | 'Ongkir menyusul'
  | 'Perlu dicek';

export type FulfillmentStage = 'Kemas' | 'Kirim' | 'Hold' | 'Selesai';

export interface ReceiptOcrData {
  nominal: number | null;
  transferDateTime: string;
  senderName: string;
  recipientName: string;
  sourceBank: string;
  destBank: string;
  referenceNumber: string;
  transferStatusText: string;
}

export interface ImageAttachment {
  id: string;
  name: string;
  dataUrl: string;
  fingerprint: string; // SHA-256 or deterministic hash for duplicate detection
  createdAt: string;
}

export interface HistoryEntry {
  id: string;
  timestamp: string;
  userName: string;
  action: string;
  oldValue?: string;
  newValue?: string;
}

export interface Transaction {
  id: string;
  sessionId: string;
  createdAt: string;
  updatedAt: string;
  version: number; // optimistic concurrency control
  operatorId: string;
  operatorName: string;
  buyerName: string;
  pairCount: number;
  shippingType: ShippingType;
  shippingIncludedAmount: number;
  shippingSeparateAmount: number;
  shippingStatus: ShippingProofStatus;
  shippingFundsStatus: FundsStatus;
  shippingProof?: ImageAttachment;
  shippingOcr?: ReceiptOcrData;
  shippingFlagReason?: string;
  discountAmount: number;
  paymentProof: ImageAttachment;
  shoePhotos: ImageAttachment[];
  ocr: ReceiptOcrData;
  dataStatus: DataStatus;
  fundsStatus: FundsStatus;
  flagReason?: string;
  fulfillmentStage: FulfillmentStage;
  trackingNumber?: string;
  holdReason?: string;
  note?: string;
  paymentType?: PaymentType;
  agreedTotalAmount?: number;
  dpAmount?: number;
  settlementDueDate?: string;
  settlementAmount?: number;
  settlementProof?: ImageAttachment;
  settlementFundsStatus?: FundsStatus;
  settlementPaidAt?: string;
  pendingOfflineSync?: boolean;
  history: HistoryEntry[];
}

export interface ReportSummary {
  readyTransactionCount: number;
  pendingCheckCount: number;
  processingCount: number;
  cancelledCount: number;
  uncheckedFundsCount: number;
  pendingShippingCount: number;
  pendingDpCount: number;
  totalPendingDpBalance: number;
  totalPairs: number;
  totalReceived: number;
  totalShipping: number;
  shoeSales: number;
  averagePricePerPair: number | null;
  totalDiscount: number;
  operatorBreakdown: Array<{
    operatorId: string;
    operatorName: string;
    role: UserRole;
    transactionCount: number;
    pairCount: number;
  }>;
}

export interface ReportVersion {
  versionNumber: string;
  createdAt: string;
  createdBy: string;
  summary: ReportSummary;
  transactionIds: string[];
  shareUrl: string;
}

export interface SalesSession {
  id: string;
  number: number;
  openedAt: string;
  closedAt?: string;
  status: 'Aktif' | 'Ditutup';
  reportVersions: ReportVersion[];
}

export type AppRoute =
  | 'input'
  | 'transaksi'
  | 'perlu-dicek'
  | 'pengiriman'
  | 'pengeluaran'
  | 'stok'
  | 'laporan'
  | 'tutup-penjualan'
  | 'admin';

export type StockEntryType = 'masuk' | 'koreksi';

export interface StockEntry {
  id: string;
  createdAt: string;
  createdById: string;
  createdByName: string;
  type: StockEntryType;
  quantity: number;
  note?: string;
}

export interface StockSummary {
  totalIn: number;
  totalSoldGlobal: number;
  remainingStock: number;
}

export interface Expense {
  id: string;
  sessionId: string;
  createdAt: string;
  createdById: string;
  createdByName: string;
  category: string;
  description: string;
  amount: number;
  note?: string;
  proof?: ImageAttachment;
}

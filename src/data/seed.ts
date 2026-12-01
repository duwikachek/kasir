import { SalesSession, Transaction, UserAccount } from '../types/sales';

export const SEED_ACCOUNTS: UserAccount[] = [
  {
    id: 'usr-vinay',
    username: 'vinay.admin',
    name: 'Vinay',
    pin: '123456',
    role: 'penginput',
    active: true,
  },
  {
    id: 'usr-asrul',
    username: 'asrul.pengiriman',
    name: 'Asrul',
    pin: '112233',
    role: 'admin',
    active: true,
  },
  {
    id: 'usr-juarasepatu',
    username: 'juarasepatu',
    name: 'Juara Sepatu',
    pin: '050608',
    role: 'atasan',
    active: true,
  },
];

// Clean inline SVG data URLs so demo works 100% offline with zero broken images
function makeReceiptSvg(bank: string, amount: string, ref: string, sender: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="420" viewBox="0 0 320 420">
    <rect width="320" height="420" fill="#1B1B1D"/>
    <rect x="20" y="20" width="280" height="380" rx="12" fill="#2A2A2C" stroke="#474649"/>
    <text x="160" y="64" text-anchor="middle" fill="#4AE176" font-family="sans-serif" font-size="16" font-weight="bold">TRANSFER BERHASIL</text>
    <text x="160" y="96" text-anchor="middle" fill="#ADAAAD" font-family="sans-serif" font-size="13">${bank} Mobile</text>
    <text x="160" y="145" text-anchor="middle" fill="#E5E1E4" font-family="monospace" font-size="26" font-weight="bold">${amount}</text>
    <line x1="40" y1="175" x2="280" y2="175" stroke="#474649"/>
    <text x="40" y="210" fill="#ADAAAD" font-family="sans-serif" font-size="12">Pengirim</text>
    <text x="280" y="210" text-anchor="end" fill="#E5E1E4" font-family="sans-serif" font-size="12">${sender}</text>
    <text x="40" y="242" fill="#ADAAAD" font-family="sans-serif" font-size="12">Penerima</text>
    <text x="280" y="242" text-anchor="end" fill="#E5E1E4" font-family="sans-serif" font-size="12">JUARA THRIFT</text>
    <text x="40" y="274" fill="#ADAAAD" font-family="sans-serif" font-size="12">No. Ref</text>
    <text x="280" y="274" text-anchor="end" fill="#FFB59A" font-family="monospace" font-size="12">${ref}</text>
    <text x="40" y="306" fill="#ADAAAD" font-family="sans-serif" font-size="12">Tanggal</text>
    <text x="280" y="306" text-anchor="end" fill="#E5E1E4" font-family="monospace" font-size="12">29/11/2026</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makeShoeSvg(label: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <rect width="240" height="240" fill="#201F21"/>
    <circle cx="120" cy="110" r="64" fill="${accent}" fill-opacity="0.16"/>
    <path d="M55 135 C75 135 88 100 105 95 C120 90 135 112 162 115 C182 117 192 126 192 140 L52 145 Z" fill="${accent}"/>
    <rect x="50" y="143" width="144" height="12" rx="4" fill="#E5E1E4"/>
    <text x="120" y="196" text-anchor="middle" fill="#ADAAAD" font-family="sans-serif" font-size="13" font-weight="600">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const SEED_SESSION: SalesSession = {
  id: 'sesi-14',
  number: 14,
  openedAt: '2026-11-29T09:00:00+07:00',
  status: 'Aktif',
  reportVersions: [
    {
      versionNumber: 'v1.0',
      createdAt: '2026-11-29T14:25:00+07:00',
      createdBy: 'Sari',
      summary: {
        readyTransactionCount: 3,
        pendingCheckCount: 3,
        processingCount: 0,
        cancelledCount: 1,
        uncheckedFundsCount: 2,
        pendingShippingCount: 1,
        pendingDpCount: 0,
        totalPendingDpBalance: 0,
        totalPairs: 4,
        totalReceived: 450000,
        totalShipping: 50000,
        shoeSales: 400000,
        averagePricePerPair: 100000,
        totalDiscount: 15000,
        operatorBreakdown: [
          {
            operatorId: 'usr-andi',
            operatorName: 'Andi',
            role: 'penginput',
            transactionCount: 2,
            pairCount: 3,
          },
          {
            operatorId: 'usr-sari',
            operatorName: 'Sari',
            role: 'admin',
            transactionCount: 1,
            pairCount: 1,
          },
        ],
      },
      transactionIds: ['TRX-20261129-128', 'TRX-20261129-127', 'TRX-20261129-126'],
      shareUrl: 'https://juara.app/l/sesi-14-v1',
    },
  ],
};

/**
 * Seed transactions match the exact PRD calculation example:
 * 3 Siap transactions with 4 pairs total:
 * - Payment proofs: 230.000 + 120.000 + 80.000 = 430.000
 * - Included shipping: 30.000 (on Rizky Pratama)
 * - Separate shipping (Lengkap): 20.000 (on Dimas Saputra)
 * - Discount: 15.000
 * => Total diterima = 450.000, Total ongkir = 50.000, Penjualan sepatu = 400.000, Rata-rata = 100.000/pasang!
 * Plus 3 Perlu dicek items and 1 Dibatalkan item for rich UI testing.
 */
export const SEED_TRANSACTIONS: Transaction[] = [
  {
    id: 'TRX-20261129-128',
    sessionId: 'sesi-14',
    createdAt: '2026-11-29T14:22:00+07:00',
    updatedAt: '2026-11-29T14:22:00+07:00',
    version: 1,
    operatorId: 'usr-andi',
    operatorName: 'Andi',
    buyerName: 'Rizky Pratama',
    pairCount: 2,
    shippingType: 'termasuk',
    shippingIncludedAmount: 30000,
    shippingSeparateAmount: 0,
    shippingStatus: 'Lengkap',
    shippingFundsStatus: 'Dana sudah masuk',
    discountAmount: 15000,
    paymentProof: {
      id: 'file-pay-128',
      name: 'BCA_29Nov_1422.jpg',
      dataUrl: makeReceiptSvg('BCA', 'Rp230.000', 'BCA99104281', 'RIZKY P'),
      fingerprint: 'seed-fp-128',
      createdAt: '2026-11-29T14:22:00+07:00',
    },
    shoePhotos: [
      {
        id: 'file-shoe-128-1',
        name: 'nb550_2pasang.jpg',
        dataUrl: makeShoeSvg('NB 550 · 2 psg', '#FF6B2B'),
        fingerprint: 'seed-shoe-128-1',
        createdAt: '2026-11-29T14:22:00+07:00',
      },
    ],
    ocr: {
      nominal: 230000,
      transferDateTime: '29/11 14:21',
      senderName: 'RIZKY PRATAMA',
      recipientName: 'JUARA THRIFT',
      sourceBank: 'BCA',
      destBank: 'BCA',
      referenceNumber: 'BCA99104281',
      transferStatusText: 'Berhasil',
    },
    dataStatus: 'Siap',
    fundsStatus: 'Dana sudah masuk',
    fulfillmentStage: 'Kemas',
    history: [
      {
        id: 'hist-128-1',
        timestamp: '2026-11-29T14:22:00+07:00',
        userName: 'Andi',
        action: 'Input transaksi & OCR lolos cek (Siap)',
      },
      {
        id: 'hist-128-2',
        timestamp: '2026-11-29T14:24:00+07:00',
        userName: 'Sari',
        action: 'Tandai Dana sudah masuk',
        oldValue: 'Belum dicek',
        newValue: 'Dana sudah masuk',
      },
    ],
  },
  {
    id: 'TRX-20261129-127',
    sessionId: 'sesi-14',
    createdAt: '2026-11-29T14:05:00+07:00',
    updatedAt: '2026-11-29T14:05:00+07:00',
    version: 1,
    operatorId: 'usr-sari',
    operatorName: 'Sari',
    buyerName: 'Dimas Saputra',
    pairCount: 1,
    shippingType: 'terpisah',
    shippingIncludedAmount: 0,
    shippingSeparateAmount: 20000,
    shippingStatus: 'Lengkap',
    shippingFundsStatus: 'Belum dicek',
    shippingProof: {
      id: 'file-ship-127',
      name: 'Mandiri_Ongkir_127.jpg',
      dataUrl: makeReceiptSvg('Mandiri', 'Rp20.000', 'MDR7721094', 'DIMAS S'),
      fingerprint: 'seed-ship-fp-127',
      createdAt: '2026-11-29T14:06:00+07:00',
    },
    shippingOcr: {
      nominal: 20000,
      transferDateTime: '29/11 14:06',
      senderName: 'DIMAS SAPUTRA',
      recipientName: 'JUARA THRIFT',
      sourceBank: 'Mandiri',
      destBank: 'BCA',
      referenceNumber: 'MDR7721094',
      transferStatusText: 'Berhasil',
    },
    discountAmount: 0,
    paymentProof: {
      id: 'file-pay-127',
      name: 'Mandiri_29Nov_1405.jpg',
      dataUrl: makeReceiptSvg('Mandiri', 'Rp120.000', 'MDR7721001', 'DIMAS S'),
      fingerprint: 'seed-fp-127',
      createdAt: '2026-11-29T14:05:00+07:00',
    },
    shoePhotos: [
      {
        id: 'file-shoe-127-1',
        name: 'samba_og.jpg',
        dataUrl: makeShoeSvg('Samba OG', '#4AE176'),
        fingerprint: 'seed-shoe-127-1',
        createdAt: '2026-11-29T14:05:00+07:00',
      },
    ],
    ocr: {
      nominal: 120000,
      transferDateTime: '29/11 14:04',
      senderName: 'DIMAS SAPUTRA',
      recipientName: 'JUARA THRIFT',
      sourceBank: 'Mandiri',
      destBank: 'BCA',
      referenceNumber: 'MDR7721001',
      transferStatusText: 'Berhasil',
    },
    dataStatus: 'Siap',
    fundsStatus: 'Belum dicek',
    fulfillmentStage: 'Kemas',
    history: [
      {
        id: 'hist-127-1',
        timestamp: '2026-11-29T14:05:00+07:00',
        userName: 'Sari',
        action: 'Input transaksi & bukti ongkir terpisah lengkap',
      },
    ],
  },
  {
    id: 'TRX-20261129-126',
    sessionId: 'sesi-14',
    createdAt: '2026-11-29T13:52:00+07:00',
    updatedAt: '2026-11-29T13:52:00+07:00',
    version: 1,
    operatorId: 'usr-andi',
    operatorName: 'Andi',
    buyerName: 'Siti Aminah',
    pairCount: 1,
    shippingType: 'tanpa',
    shippingIncludedAmount: 0,
    shippingSeparateAmount: 0,
    shippingStatus: 'Tidak ada',
    shippingFundsStatus: 'Dana sudah masuk',
    discountAmount: 0,
    paymentProof: {
      id: 'file-pay-126',
      name: 'SeaBank_1352.jpg',
      dataUrl: makeReceiptSvg('SeaBank', 'Rp80.000', 'SB8820112', 'SITI AMINAH'),
      fingerprint: 'seed-fp-126',
      createdAt: '2026-11-29T13:52:00+07:00',
    },
    shoePhotos: [
      {
        id: 'file-shoe-126-1',
        name: 'converse_70s.jpg',
        dataUrl: makeShoeSvg('Chuck 70s', '#71D2FF'),
        fingerprint: 'seed-shoe-126-1',
        createdAt: '2026-11-29T13:52:00+07:00',
      },
    ],
    ocr: {
      nominal: 80000,
      transferDateTime: '29/11 13:50',
      senderName: 'SITI AMINAH',
      recipientName: 'JUARA THRIFT',
      sourceBank: 'SeaBank',
      destBank: 'BCA',
      referenceNumber: 'SB8820112',
      transferStatusText: 'Berhasil',
    },
    dataStatus: 'Siap',
    fundsStatus: 'Belum dicek',
    fulfillmentStage: 'Kirim',
    trackingNumber: 'JNE-88291044',
    history: [
      {
        id: 'hist-126-1',
        timestamp: '2026-11-29T13:52:00+07:00',
        userName: 'Andi',
        action: 'Input transaksi (Tanpa ongkir)',
      },
    ],
  },
  {
    id: 'TRX-20261129-125',
    sessionId: 'sesi-14',
    createdAt: '2026-11-29T14:18:00+07:00',
    updatedAt: '2026-11-29T14:18:00+07:00',
    version: 1,
    operatorId: 'usr-andi',
    operatorName: 'Andi',
    buyerName: 'Aulia Rahman',
    pairCount: 1,
    shippingType: 'termasuk',
    shippingIncludedAmount: 15000,
    shippingSeparateAmount: 0,
    shippingStatus: 'Lengkap',
    shippingFundsStatus: 'Belum dicek',
    discountAmount: 0,
    paymentProof: {
      id: 'file-pay-125',
      name: 'BCA_buram_1418.jpg',
      dataUrl: makeReceiptSvg('BCA', 'Rp ???', '99482104BCA', 'AULIA R'),
      fingerprint: 'seed-fp-125',
      createdAt: '2026-11-29T14:18:00+07:00',
    },
    shoePhotos: [
      {
        id: 'file-shoe-125-1',
        name: 'air_force_1.jpg',
        dataUrl: makeShoeSvg('Air Force 1', '#FFB95F'),
        fingerprint: 'seed-shoe-125-1',
        createdAt: '2026-11-29T14:18:00+07:00',
      },
    ],
    ocr: {
      nominal: null,
      transferDateTime: '29/11 14:16',
      senderName: 'AULIA RAHMAN',
      recipientName: 'JUARA THRIFT',
      sourceBank: 'BCA',
      destBank: 'BCA',
      referenceNumber: '99482104BCA',
      transferStatusText: 'Berhasil',
    },
    dataStatus: 'Perlu dicek',
    fundsStatus: 'Belum dicek',
    flagReason: 'Nominal transfer tidak terbaca OCR',
    fulfillmentStage: 'Hold',
    history: [
      {
        id: 'hist-125-1',
        timestamp: '2026-11-29T14:18:00+07:00',
        userName: 'Andi',
        action: 'Ditandai Perlu dicek: Nominal transfer tidak terbaca OCR',
      },
    ],
  },
  {
    id: 'TRX-20261129-124',
    sessionId: 'sesi-14',
    createdAt: '2026-11-29T13:48:00+07:00',
    updatedAt: '2026-11-29T13:48:00+07:00',
    version: 1,
    operatorId: 'usr-andi',
    operatorName: 'Andi',
    buyerName: 'Nadia Kusuma',
    pairCount: 1,
    shippingType: 'terpisah',
    shippingIncludedAmount: 0,
    shippingSeparateAmount: 0,
    shippingStatus: 'Ongkir menyusul',
    shippingFundsStatus: 'Belum dicek',
    discountAmount: 0,
    paymentProof: {
      id: 'file-pay-124',
      name: 'BRI_1348.jpg',
      dataUrl: makeReceiptSvg('BRI', 'Rp120.000', 'BRI5510291', 'NADIA K'),
      fingerprint: 'seed-fp-124',
      createdAt: '2026-11-29T13:48:00+07:00',
    },
    shoePhotos: [
      {
        id: 'file-shoe-124-1',
        name: 'vans_oldskool.jpg',
        dataUrl: makeShoeSvg('Vans OldSkool', '#FFB59A'),
        fingerprint: 'seed-shoe-124-1',
        createdAt: '2026-11-29T13:48:00+07:00',
      },
    ],
    ocr: {
      nominal: 120000,
      transferDateTime: '29/11 13:47',
      senderName: 'NADIA KUSUMA',
      recipientName: 'TOKO LAIN',
      sourceBank: 'BRI',
      destBank: 'BRI',
      referenceNumber: 'BRI5510291',
      transferStatusText: 'Berhasil',
    },
    dataStatus: 'Perlu dicek',
    fundsStatus: 'Belum dicek',
    flagReason: 'Penerima "TOKO LAIN" tidak cocok dengan rekening toko',
    fulfillmentStage: 'Hold',
    history: [
      {
        id: 'hist-124-1',
        timestamp: '2026-11-29T13:48:00+07:00',
        userName: 'Andi',
        action: 'Ditandai Perlu dicek: Penerima tidak cocok · Ongkir menyusul',
      },
    ],
  },
  {
    id: 'TRX-20261129-123',
    sessionId: 'sesi-14',
    createdAt: '2026-11-29T13:15:00+07:00',
    updatedAt: '2026-11-29T13:30:00+07:00',
    version: 2,
    operatorId: 'usr-andi',
    operatorName: 'Andi',
    buyerName: 'Fajar Nugroho',
    pairCount: 1,
    shippingType: 'tanpa',
    shippingIncludedAmount: 0,
    shippingSeparateAmount: 0,
    shippingStatus: 'Tidak ada',
    shippingFundsStatus: 'Belum dicek',
    discountAmount: 0,
    paymentProof: {
      id: 'file-pay-123',
      name: 'GoPay_1315.jpg',
      dataUrl: makeReceiptSvg('GoPay', 'Rp95.000', 'GP119201', 'FAJAR N'),
      fingerprint: 'seed-fp-123',
      createdAt: '2026-11-29T13:15:00+07:00',
    },
    shoePhotos: [
      {
        id: 'file-shoe-123-1',
        name: 'puma_suede.jpg',
        dataUrl: makeShoeSvg('Puma Suede', '#787679'),
        fingerprint: 'seed-shoe-123-1',
        createdAt: '2026-11-29T13:15:00+07:00',
      },
    ],
    ocr: {
      nominal: 95000,
      transferDateTime: '29/11 13:14',
      senderName: 'FAJAR NUGROHO',
      recipientName: 'JUARA THRIFT',
      sourceBank: 'GoPay',
      destBank: 'BCA',
      referenceNumber: 'GP119201',
      transferStatusText: 'Berhasil',
    },
    dataStatus: 'Dibatalkan',
    fundsStatus: 'Belum dicek',
    fulfillmentStage: 'Selesai',
    history: [
      {
        id: 'hist-123-1',
        timestamp: '2026-11-29T13:15:00+07:00',
        userName: 'Andi',
        action: 'Input transaksi',
      },
      {
        id: 'hist-123-2',
        timestamp: '2026-11-29T13:30:00+07:00',
        userName: 'Sari',
        action: 'Transaksi dibatalkan (pembeli tukar size batal)',
        oldValue: 'Siap',
        newValue: 'Dibatalkan',
      },
    ],
  },
];

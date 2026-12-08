import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { SEED_ACCOUNTS, SEED_SESSION, SEED_TRANSACTIONS } from '../data/seed';
import {
  bootstrapGasBackend,
  callGasApi,
  getSavedAuthToken,
  getSavedGasUrl,
  loginGasBackend,
  setSavedAuthToken,
  setSavedGasUrl,
} from '../services/api';
import { runBrowserOcr } from '../services/ocr';
import {
  AppRoute,
  Expense,
  FulfillmentStage,
  ImageAttachment,
  PaymentType,
  ReceiptOcrData,
  ReportSummary,
  SalesSession,
  ShippingType,
  StockEntry,
  StockEntryType,
  StockSummary,
  Transaction,
  UserAccount,
  UserRole,
} from '../types/sales';
import { calculateReportSummary, evaluateTransactionRules } from '../utils/calculations';
import {
  getAllOfflineQueue,
  isLikelyNetworkError,
  OfflineQueueItem,
  putOfflineQueueItem,
  removeOfflineQueueItem,
} from '../utils/offlineQueue';

const STORAGE_KEY = 'juara_jualan_state_v1';
const LIVE_CACHE_KEY = 'juara_jualan_live_cache_v1';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  text: string;
}

export interface CreateTransactionInput {
  buyerName: string;
  pairCount: number;
  shippingType: ShippingType;
  shippingIncludedAmount: number;
  shippingSeparateAmount: number;
  discountAmount: number;
  paymentProof: ImageAttachment;
  shoePhotos: ImageAttachment[];
  shippingProof?: ImageAttachment;
  paymentType?: PaymentType;
  agreedTotalAmount?: number;
  dpAmount?: number;
  settlementDueDate?: string;
  note?: string;
  clientRequestId?: string;
}

interface PersistedState {
  currentUserId: string | null;
  failedAttempts: Record<string, number>;
  session: SalesSession;
  transactions: Transaction[];
  expenses?: Expense[];
  stockEntries?: StockEntry[];
}

export interface CreateExpenseInput {
  category: string;
  description: string;
  amount: number;
  note?: string;
  proof?: ImageAttachment;
}

export interface CreateStockInput {
  type: StockEntryType;
  quantity: number;
  note?: string;
}

interface AppStoreValue {
  currentUser: UserAccount | null;
  accounts: UserAccount[];
  session: SalesSession;
  sessions: SalesSession[];
  viewSessionId: string;
  selectViewSession: (sessionId: string) => Promise<void>;
  transactions: Transaction[];
  expenses: Expense[];
  totalExpenses: number;
  createExpense: (input: CreateExpenseInput) => Promise<{ ok: boolean; error?: string }>;
  deleteExpense: (id: string) => Promise<{ ok: boolean; error?: string }>;
  stockEntries: StockEntry[];
  stockSummary: StockSummary;
  createStockEntry: (input: CreateStockInput) => Promise<{ ok: boolean; error?: string }>;
  deleteStockEntry: (id: string) => Promise<{ ok: boolean; error?: string }>;
  summary: ReportSummary;
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  ocrActiveCount: number;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (type: ToastMessage['type'], text: string) => void;
  gasUrl: string;
  isLiveBackend: boolean;
  isSyncing: boolean;
  isOnline: boolean;
  offlineQueueCount: number;
  syncOfflineQueue: () => Promise<void>;
  updateGasUrl: (url: string) => void;
  refreshFromBackend: () => Promise<void>;
  login: (username: string, pin: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  createTransaction: (
    input: CreateTransactionInput
  ) => Promise<{ ok: boolean; transaction?: Transaction; error?: string }>;
  approveCheckedTransaction: (
    id: string,
    expectedVersion: number,
    updates: {
      nominal: number;
      transferDateTime: string;
      sourceBank: string;
      referenceNumber: string;
      recipientName?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  updateTransactionDetails: (
    id: string,
    expectedVersion: number,
    updates: {
      buyerName: string;
      pairCount: number;
      discountAmount: number;
      shippingIncludedAmount: number;
      shippingSeparateAmount: number;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  cancelTransaction: (
    id: string,
    expectedVersion: number,
    reason?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  markFundsReceived: (id: string, target: 'main' | 'shipping' | 'settlement') => Promise<void>;
  attachSeparateShippingProof: (
    id: string,
    amount: number,
    proof: ImageAttachment
  ) => Promise<void>;
  attachSettlementProof: (
    id: string,
    amount: number,
    proof: ImageAttachment
  ) => Promise<void>;
  updateFulfillmentStage: (
    id: string,
    stage: FulfillmentStage,
    trackingNumber?: string,
    holdReason?: string
  ) => Promise<void>;
  closeSessionAndSaveReport: () => Promise<{ ok: boolean; error?: string; shareUrl?: string }>;
  openNewSession: () => Promise<{ ok: boolean; error?: string }>;
  adminUsers: UserAccount[];
  fetchAdminUsers: () => Promise<void>;
  createUserAccount: (input: {
    username: string;
    name: string;
    pin: string;
    role: UserRole;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleUserActive: (id: string, active: boolean) => Promise<{ ok: boolean; error?: string }>;
  resetUserPin: (id: string, newPin: string) => Promise<{ ok: boolean; error?: string }>;
  resetDemoData: () => void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.transactions) && parsed.session) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    currentUserId: null,
    failedAttempts: {},
    session: SEED_SESSION,
    transactions: SEED_TRANSACTIONS,
  };
}

interface LiveCache {
  user: UserAccount;
  session: SalesSession;
}

function loadLiveCache(): LiveCache | null {
  try {
    const raw = localStorage.getItem(LIVE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveCache;
    if (parsed?.user && parsed?.session) return parsed;
  } catch {
    // ignore corrupted cache
  }
  return null;
}

function saveLiveCache(cache: LiveCache | null): void {
  try {
    if (cache) {
      localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(cache));
    } else {
      localStorage.removeItem(LIVE_CACHE_KEY);
    }
  } catch {
    // ignore quota exceeded
  }
}

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initial] = useState<PersistedState>(() => loadInitialState());
  const [initialLiveCache] = useState<LiveCache | null>(() => loadLiveCache());
  const [gasUrl, setGasUrlState] = useState<string>(() => getSavedGasUrl());
  const [authToken, setAuthToken] = useState<string | null>(() => getSavedAuthToken());
  const [liveUser, setLiveUser] = useState<UserAccount | null>(() =>
    getSavedGasUrl() && getSavedAuthToken() ? initialLiveCache?.user ?? null : null
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(initial.currentUserId);
  const [failedAttempts, setFailedAttempts] = useState<Record<string, number>>(
    initial.failedAttempts
  );
  const [session, setSession] = useState<SalesSession>(() =>
    getSavedGasUrl() && getSavedAuthToken() && initialLiveCache?.session
      ? initialLiveCache.session
      : initial.session
  );
  const [sessions, setSessions] = useState<SalesSession[]>(() => [
    getSavedGasUrl() && getSavedAuthToken() && initialLiveCache?.session
      ? initialLiveCache.session
      : initial.session,
  ]);
  const [viewSessionId, setViewSessionId] = useState<string>(() =>
    getSavedGasUrl() && getSavedAuthToken() && initialLiveCache?.session
      ? initialLiveCache.session.id
      : initial.session.id
  );
  const viewSessionIdRef = useRef<string>(viewSessionId);
  const [transactions, setTransactions] = useState<Transaction[]>(initial.transactions);
  const [expenses, setExpenses] = useState<Expense[]>(initial.expenses ?? []);
  const [stockEntries, setStockEntries] = useState<StockEntry[]>(initial.stockEntries ?? []);
  const [serverStockSummary, setServerStockSummary] = useState<StockSummary | null>(null);
  const [route, setRoute] = useState<AppRoute>('input');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isSyncingState, setIsSyncing] = useState(false);
  const [uploadCount, setUploadCount] = useState(0);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const isFlushingQueueRef = useRef(false);
  const isSyncing = isSyncingState || uploadCount > 0;

  const [accounts, setAccounts] = useState<UserAccount[]>(SEED_ACCOUNTS);
  const [adminUsers, setAdminUsers] = useState<UserAccount[]>(SEED_ACCOUNTS);
  const isLiveBackend = Boolean(gasUrl);

  const currentUser = useMemo(() => {
    if (isLiveBackend) return liveUser;
    return accounts.find((a) => a.id === currentUserId) ?? null;
  }, [accounts, currentUserId, isLiveBackend, liveUser]);

  useEffect(() => {
    if (currentUser?.role === 'atasan') {
      setRoute('laporan');
    }
  }, [currentUser?.role]);

  useEffect(() => {
    if (isLiveBackend) return;
    try {
      const payload: PersistedState = {
        currentUserId,
        failedAttempts,
        session,
        transactions,
        expenses,
        stockEntries,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota exceeded
    }
  }, [currentUserId, expenses, failedAttempts, isLiveBackend, session, stockEntries, transactions]);

  useEffect(() => {
    if (!isLiveBackend || !liveUser) return;
    saveLiveCache({ user: liveUser, session });
  }, [isLiveBackend, liveUser, session]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const updateGasUrl = useCallback(
    (url: string) => {
      const clean = url.trim();
      setSavedGasUrl(clean);
      setGasUrlState(clean);
      setSavedAuthToken(null);
      setAuthToken(null);
      setLiveUser(null);
      setCurrentUserId(null);
      saveLiveCache(null);
      if (!clean) {
        setSession(SEED_SESSION);
        setTransactions(SEED_TRANSACTIONS);
        pushToast('info', 'Beralih ke Mode Demo Lokal.');
      } else {
        pushToast('success', 'URL Google Apps Script disimpan.');
      }
    },
    [pushToast]
  );

  const refreshFromBackend = useCallback(
    async (overrideSessionId?: string) => {
      if (!gasUrl || !authToken) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return;
      }
      const targetSessionId = overrideSessionId ?? viewSessionIdRef.current;
      setIsSyncing(true);
      try {
        const res = await bootstrapGasBackend(gasUrl, authToken, targetSessionId);
        setIsSyncing(false);
        if (!res.ok) {
          if (res.code === 'UNAUTHORIZED') {
            setSavedAuthToken(null);
            setAuthToken(null);
            setLiveUser(null);
            saveLiveCache(null);
          }
          pushToast('error', res.error ?? 'Gagal menyinkronkan data.');
          return;
        }
        if (res.user) setLiveUser(res.user);
        if (res.session) {
          setSession(res.session);
          if (!overrideSessionId && viewSessionIdRef.current !== 'ALL') {
            const existsInList = res.sessions?.some((s) => s.id === viewSessionIdRef.current);
            if (!existsInList) {
              viewSessionIdRef.current = res.session.id;
              setViewSessionId(res.session.id);
            }
          }
        }
        if (res.sessions && res.sessions.length > 0) {
          setSessions(res.sessions);
        }
        if (res.transactions) {
          const queued = await getAllOfflineQueue();
          const queuedTrx = queued.map((q) => q.localTransaction);
          const serverClientIds = new Set(res.transactions.map((t) => t.id));
          const pendingOnly = queuedTrx.filter(
            (q) =>
              !serverClientIds.has(q.id) &&
              (targetSessionId === 'ALL' || q.sessionId === targetSessionId)
          );
          setTransactions([...pendingOnly, ...res.transactions]);
          setOfflineQueueCount(queued.length);
        }
        if (Array.isArray(res.expenses)) {
          setExpenses(res.expenses);
        }
        if (res.stockSummary) {
          setServerStockSummary(res.stockSummary);
        }
        if (Array.isArray(res.stockEntries)) {
          setStockEntries(res.stockEntries);
        }
      } catch {
        setIsSyncing(false);
      }
    },
    [authToken, gasUrl, pushToast]
  );

  const selectViewSession = useCallback(
    async (targetSessionId: string) => {
      viewSessionIdRef.current = targetSessionId;
      setViewSessionId(targetSessionId);
      if (isLiveBackend && authToken) {
        await refreshFromBackend(targetSessionId);
      }
    },
    [authToken, isLiveBackend, refreshFromBackend]
  );

  // Auto-bootstrap on reload if token exists in live mode
  useEffect(() => {
    if (isLiveBackend && authToken) {
      void refreshFromBackend();
    }
  }, [authToken, isLiveBackend, refreshFromBackend]);

  // Load pending offline queue from IndexedDB on startup
  useEffect(() => {
    if (!isLiveBackend) return;
    void (async () => {
      const queued = await getAllOfflineQueue();
      setOfflineQueueCount(queued.length);
      if (queued.length > 0) {
        setTransactions((prev) => {
          const existingIds = new Set(prev.map((t) => t.id));
          const toPrepend = queued
            .map((q) => q.localTransaction)
            .filter((t) => !existingIds.has(t.id));
          return toPrepend.length > 0 ? [...toPrepend, ...prev] : prev;
        });
      }
    })();
  }, [isLiveBackend]);

  const login = useCallback(
    async (username: string, pin: string): Promise<{ ok: boolean; error?: string }> => {
      if (isLiveBackend) {
        setIsSyncing(true);
        const res = await loginGasBackend(gasUrl, username, pin);
        if (!res.ok || !res.token || !res.user) {
          setIsSyncing(false);
          return { ok: false, error: res.error ?? 'Login gagal.' };
        }
        setSavedAuthToken(res.token);
        setAuthToken(res.token);
        setLiveUser(res.user);
        const boot = await bootstrapGasBackend(gasUrl, res.token);
        setIsSyncing(false);
        if (boot.ok) {
          if (boot.session) {
            setSession(boot.session);
            viewSessionIdRef.current = boot.session.id;
            setViewSessionId(boot.session.id);
          }
          if (boot.sessions && boot.sessions.length > 0) {
            setSessions(boot.sessions);
          }
          if (boot.transactions) setTransactions(boot.transactions);
          if (Array.isArray(boot.expenses)) setExpenses(boot.expenses);
          else setExpenses([]);
          if (boot.stockSummary) setServerStockSummary(boot.stockSummary);
          if (Array.isArray(boot.stockEntries)) setStockEntries(boot.stockEntries);
          else setStockEntries([]);
        }
        setRoute(res.user.role === 'atasan' ? 'laporan' : 'input');
        pushToast('success', `Selamat datang, ${res.user.name} (Google Sheets)`);
        return { ok: true };
      }

      const normalized = username.trim().toLowerCase();
      const account = accounts.find((a) => a.username.toLowerCase() === normalized);
      if (!account || !account.active) {
        return { ok: false, error: 'Username tidak ditemukan atau nonaktif.' };
      }

      const attempts = failedAttempts[account.username] ?? 0;
      if (attempts >= 5) {
        return {
          ok: false,
          error: 'Akun terkunci (5x salah PIN). Hubungi Admin untuk reset.',
        };
      }

      if (account.pin !== pin) {
        const nextAttempts = attempts + 1;
        setFailedAttempts((prev) => ({ ...prev, [account.username]: nextAttempts }));
        const remaining = 5 - nextAttempts;
        return {
          ok: false,
          error:
            remaining > 0
              ? `PIN salah. Sisa percobaan: ${remaining} kali.`
              : 'Akun terkunci karena 5 kali salah PIN.',
        };
      }

      setFailedAttempts((prev) => ({ ...prev, [account.username]: 0 }));
      setCurrentUserId(account.id);
      setRoute(account.role === 'atasan' ? 'laporan' : 'input');
      pushToast('success', `Selamat datang, ${account.name}`);
      return { ok: true };
    },
    [accounts, failedAttempts, gasUrl, isLiveBackend, pushToast]
  );

  const logout = useCallback(() => {
    setSavedAuthToken(null);
    setAuthToken(null);
    setLiveUser(null);
    setCurrentUserId(null);
    setExpenses([]);
    setStockEntries([]);
    setServerStockSummary(null);
    saveLiveCache(null);
    setRoute('input');
  }, []);

  const processOcrInBackground = useCallback(
    async (trxId: string, fileName: string, buyerName: string, dataUrl: string) => {
      const ocrResult: ReceiptOcrData = await runBrowserOcr(fileName, buyerName, dataUrl);
      const nowIso = new Date().toISOString();

      let computedStatus: Transaction['dataStatus'] = 'Perlu dicek';
      let computedFlag: string | undefined;

      setTransactions((prev) => {
        const target = prev.find((t) => t.id === trxId);
        if (!target || target.dataStatus === 'Dibatalkan') return prev;

        const flagReason = evaluateTransactionRules(
          {
            id: target.id,
            paymentFingerprint: target.paymentProof.fingerprint,
            referenceNumber: ocrResult.referenceNumber,
            nominal: ocrResult.nominal,
            transferDateTime: ocrResult.transferDateTime,
            recipientName: ocrResult.recipientName,
            transferStatusText: ocrResult.transferStatusText,
            shippingType: target.shippingType,
            shippingIncludedAmount: target.shippingIncludedAmount,
          },
          prev
        );

        computedFlag = flagReason ?? undefined;
        computedStatus = flagReason ? 'Perlu dicek' : 'Siap';

        return prev.map((t) =>
          t.id === trxId
            ? {
                ...t,
                updatedAt: nowIso,
                version: t.version + 1,
                ocr: ocrResult,
                dataStatus: computedStatus,
                flagReason: computedFlag,
                fulfillmentStage:
                  computedStatus === 'Siap' && !(t.paymentType === 'dp' && !t.settlementProof)
                    ? 'Kemas'
                    : 'Hold',
                history: [
                  ...t.history,
                  {
                    id: `hist-${Date.now()}`,
                    timestamp: nowIso,
                    userName: 'Sistem OCR',
                    action: computedFlag
                      ? `OCR selesai → Perlu dicek (${computedFlag})`
                      : 'OCR selesai → Lolos cek (Siap)',
                    oldValue: 'Diproses',
                    newValue: computedStatus,
                  },
                ],
              }
            : t
        );
      });

      if (isLiveBackend && authToken) {
        try {
          await callGasApi(gasUrl, {
            action: 'updateOcrAndStatus',
            token: authToken,
            id: trxId,
            ocr: ocrResult,
            dataStatus: computedStatus,
            flagReason: computedFlag ?? '',
          });
        } catch {
          // Will remain Diproses in sheet until next manual check/sync
        }
      }
    },
    [authToken, gasUrl, isLiveBackend]
  );

  const finalizeUploadedTransaction = useCallback(
    async (
      targetLocalId: string,
      realId: string,
      ocrResult: ReceiptOcrData,
      activeGasUrl: string,
      activeToken: string
    ) => {
      const doneIso = new Date().toISOString();
      let computedStatus: Transaction['dataStatus'] = 'Perlu dicek';
      let computedFlag: string | undefined;

      setTransactions((prev) => {
        const target = prev.find((t) => t.id === targetLocalId);
        if (!target || target.dataStatus === 'Dibatalkan') return prev;

        const flagReason = evaluateTransactionRules(
          {
            id: realId,
            paymentFingerprint: target.paymentProof.fingerprint,
            referenceNumber: ocrResult.referenceNumber,
            nominal: ocrResult.nominal,
            transferDateTime: ocrResult.transferDateTime,
            recipientName: ocrResult.recipientName,
            transferStatusText: ocrResult.transferStatusText,
            shippingType: target.shippingType,
            shippingIncludedAmount: target.shippingIncludedAmount,
          },
          prev.filter((x) => x.id !== targetLocalId)
        );

        computedFlag = flagReason ?? undefined;
        computedStatus = flagReason ? 'Perlu dicek' : 'Siap';

        return prev.map((t) =>
          t.id === targetLocalId
            ? {
                ...t,
                id: realId,
                updatedAt: doneIso,
                version: t.version + 1,
                pendingOfflineSync: false,
                ocr: ocrResult,
                dataStatus: computedStatus,
                flagReason: computedFlag,
                fulfillmentStage:
                  computedStatus === 'Siap' && !(t.paymentType === 'dp' && !t.settlementProof)
                    ? 'Kemas'
                    : 'Hold',
                history: [
                  ...t.history,
                  {
                    id: `hist-${Date.now()}`,
                    timestamp: doneIso,
                    userName: 'Sistem OCR',
                    action: computedFlag
                      ? `OCR selesai → Perlu dicek (${computedFlag})`
                      : 'OCR selesai → Lolos cek (Siap)',
                    oldValue: 'Diproses',
                    newValue: computedStatus,
                  },
                ],
              }
            : t
        );
      });

      await callGasApi(activeGasUrl, {
        action: 'updateOcrAndStatus',
        token: activeToken,
        id: realId,
        ocr: ocrResult,
        dataStatus: computedStatus,
        flagReason: computedFlag ?? '',
      });
    },
    []
  );

  const createTransaction = useCallback(
    async (
      input: CreateTransactionInput
    ): Promise<{ ok: boolean; transaction?: Transaction; error?: string }> => {
      const user = currentUser ?? accounts[0];
      const nowIso = new Date().toISOString();
      const seq = transactions.length + 123;
      const localId = isLiveBackend
        ? `TMP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        : `TRX-20261129-${seq}`;

      if (isLiveBackend && !authToken) {
        return { ok: false, error: 'Sesi login habis. Silakan masuk ulang.' };
      }

      const hasShippingProof = input.shippingType === 'terpisah' && Boolean(input.shippingProof);
      const shippingStatus: Transaction['shippingStatus'] =
        input.shippingType === 'terpisah'
          ? hasShippingProof
            ? 'Lengkap'
            : 'Ongkir menyusul'
          : input.shippingType === 'termasuk'
          ? 'Lengkap'
          : 'Tidak ada';

      const newTrx: Transaction = {
        id: localId,
        sessionId: session.id,
        createdAt: nowIso,
        updatedAt: nowIso,
        version: 1,
        operatorId: user.id,
        operatorName: user.name,
        buyerName: input.buyerName.trim(),
        pairCount: input.pairCount,
        shippingType: input.shippingType,
        shippingIncludedAmount:
          input.shippingType === 'termasuk' ? input.shippingIncludedAmount : 0,
        shippingSeparateAmount:
          input.shippingType === 'terpisah' ? input.shippingSeparateAmount : 0,
        shippingStatus,
        shippingFundsStatus:
          input.shippingType === 'terpisah' ? 'Belum dicek' : 'Dana sudah masuk',
        shippingProof: input.shippingProof,
        discountAmount: input.discountAmount,
        paymentProof: input.paymentProof,
        shoePhotos: input.shoePhotos,
        ocr: {
          nominal: null,
          transferDateTime: '',
          senderName: '',
          recipientName: '',
          sourceBank: '',
          destBank: '',
          referenceNumber: '',
          transferStatusText: '',
        },
        dataStatus: 'Diproses',
        fundsStatus: 'Belum dicek',
        fulfillmentStage: 'Hold',
        note: input.note?.trim() || undefined,
        paymentType: input.paymentType ?? 'lunas',
        agreedTotalAmount:
          input.paymentType === 'dp' ? input.agreedTotalAmount ?? 0 : undefined,
        dpAmount: input.paymentType === 'dp' ? input.dpAmount ?? 0 : undefined,
        settlementDueDate:
          input.paymentType === 'dp' ? input.settlementDueDate || undefined : undefined,
        settlementFundsStatus: input.paymentType === 'dp' ? 'Belum dicek' : undefined,
        history: [
          {
            id: `hist-${Date.now()}`,
            timestamp: nowIso,
            userName: user.name,
            action: 'Transaksi disimpan & masuk antrean OCR',
          },
        ],
      };

      setTransactions((prev) => [newTrx, ...prev]);
      setServerStockSummary((prev) =>
        prev
          ? {
              ...prev,
              totalSoldGlobal: prev.totalSoldGlobal + newTrx.pairCount,
              remainingStock: prev.remainingStock - newTrx.pairCount,
            }
          : prev
      );

      if (!isLiveBackend || !authToken) {
        pushToast('success', `${newTrx.buyerName} tersimpan. OCR membaca di latar belakang.`);
        void processOcrInBackground(
          newTrx.id,
          newTrx.paymentProof.name,
          newTrx.buyerName,
          newTrx.paymentProof.dataUrl
        );
        return { ok: true, transaction: newTrx };
      }

      const enqueueOffline = async (
        localTrx: Transaction,
        ocrResult?: ReceiptOcrData
      ) => {
        const queuedTrx: Transaction = {
          ...localTrx,
          pendingOfflineSync: true,
          ...(ocrResult ? { ocr: ocrResult } : {}),
        };
        setTransactions((prev) =>
          prev.map((t) => (t.id === localTrx.id ? queuedTrx : t))
        );
        const item: OfflineQueueItem = {
          localId: localTrx.id,
          sessionId: localTrx.sessionId,
          createdAt: localTrx.createdAt,
          input,
          localTransaction: queuedTrx,
          ocrResult,
          retryCount: 0,
        };
        await putOfflineQueueItem(item);
        const all = await getAllOfflineQueue();
        setOfflineQueueCount(all.length);
      };

      // Live mode: jika sedang offline, langsung simpan ke antrean IndexedDB
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await enqueueOffline(newTrx);
        pushToast(
          'warning',
          `${newTrx.buyerName} disimpan offline. Akan terkirim otomatis saat sinyal kembali.`
        );
        return { ok: true, transaction: { ...newTrx, pendingOfflineSync: true } };
      }

      // Live mode online: jalankan upload Drive & OCR secara paralel di latar belakang agar form langsung siap
      pushToast('success', `${newTrx.buyerName} masuk antrean. Mengunggah & membaca OCR…`);
      setUploadCount((c) => c + 1);

      void (async () => {
        let cachedOcr: ReceiptOcrData | undefined;
        try {
          const [uploadRes, ocrResult] = await Promise.all([
            callGasApi<{ ok: boolean; id?: string; error?: string; code?: string }>(gasUrl, {
              action: 'createTransaction',
              token: authToken,
              sessionId: session.id,
              clientRequestId: input.clientRequestId,
              buyerName: input.buyerName.trim(),
              pairCount: input.pairCount,
              shippingType: input.shippingType,
              shippingIncludedAmount:
                input.shippingType === 'termasuk' ? input.shippingIncludedAmount : 0,
              shippingSeparateAmount:
                input.shippingType === 'terpisah' ? input.shippingSeparateAmount : 0,
              discountAmount: input.discountAmount,
              paymentProof: input.paymentProof,
              shoePhotos: input.shoePhotos,
              shippingProof: input.shippingProof,
              paymentType: input.paymentType ?? 'lunas',
              agreedTotalAmount: input.agreedTotalAmount ?? 0,
              dpAmount: input.dpAmount ?? 0,
              settlementDueDate: input.settlementDueDate ?? '',
              note: input.note?.trim() ?? '',
            }),
            runBrowserOcr(
              newTrx.paymentProof.name,
              newTrx.buyerName,
              newTrx.paymentProof.dataUrl
            ).then((r) => {
              cachedOcr = r;
              return r;
            }),
          ]);

          if (!uploadRes.ok || !uploadRes.id) {
            const errMsg = uploadRes.error ?? 'Gagal menyimpan ke Google Drive & Sheets.';
            setTransactions((prev) =>
              prev.map((t) =>
                t.id === localId
                  ? { ...t, dataStatus: 'Perlu dicek', flagReason: `Gagal upload: ${errMsg}` }
                  : t
              )
            );
            pushToast('error', `Upload ${newTrx.buyerName} gagal: ${errMsg}`);
            return;
          }

          await finalizeUploadedTransaction(localId, uploadRes.id, ocrResult, gasUrl, authToken);
        } catch (err) {
          if (isLikelyNetworkError(err)) {
            await enqueueOffline(newTrx, cachedOcr);
            pushToast(
              'warning',
              `Koneksi terputus. ${newTrx.buyerName} disimpan di antrean offline & akan dikirim otomatis saat sinyal kembali.`
            );
            return;
          }
          const errMsg = err instanceof Error ? err.message : 'Koneksi terputus.';
          setTransactions((prev) =>
            prev.map((t) =>
              t.id === localId
                ? { ...t, dataStatus: 'Perlu dicek', flagReason: `Gagal upload: ${errMsg}` }
                : t
            )
          );
          pushToast('error', `Upload ${newTrx.buyerName} gagal: ${errMsg}`);
        } finally {
          setUploadCount((c) => Math.max(0, c - 1));
        }
      })();

      return { ok: true, transaction: newTrx };
    },
    [
      accounts,
      authToken,
      currentUser,
      finalizeUploadedTransaction,
      gasUrl,
      isLiveBackend,
      processOcrInBackground,
      pushToast,
      session.id,
      transactions.length,
    ]
  );

  const approveCheckedTransaction = useCallback(
    async (
      id: string,
      expectedVersion: number,
      updates: {
        nominal: number;
        transferDateTime: string;
        sourceBank: string;
        referenceNumber: string;
        recipientName?: string;
      }
    ): Promise<{ ok: boolean; error?: string }> => {
      const target = transactions.find((t) => t.id === id);
      if (!target) return { ok: false, error: 'Transaksi tidak ditemukan.' };
      if (!updates.nominal || updates.nominal <= 0) {
        return { ok: false, error: 'Nominal transfer harus lebih dari Rp0.' };
      }

      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'approveChecked',
            token: authToken,
            id,
            expectedVersion,
            ...updates,
          });
          setIsSyncing(false);
          if (!res.ok) return { ok: false, error: res.error ?? 'Gagal menyetujui data.' };
        } catch (err) {
          setIsSyncing(false);
          return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
        }
      } else if (target.version !== expectedVersion) {
        return {
          ok: false,
          error: 'Data telah diubah oleh pengguna lain. Muat ulang sebelum menyimpan.',
        };
      }

      const nowIso = new Date().toISOString();
      const user = currentUser ?? accounts[0];

      setTransactions((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                updatedAt: nowIso,
                version: t.version + 1,
                ocr: {
                  ...t.ocr,
                  nominal: updates.nominal,
                  transferDateTime: updates.transferDateTime,
                  sourceBank: updates.sourceBank,
                  referenceNumber: updates.referenceNumber,
                  recipientName: updates.recipientName || 'JUARA THRIFT',
                  transferStatusText: 'Berhasil',
                },
                dataStatus: 'Siap',
                flagReason: undefined,
                fulfillmentStage: t.shippingStatus === 'Ongkir menyusul' ? 'Hold' : 'Kemas',
                history: [
                  ...t.history,
                  {
                    id: `hist-${Date.now()}`,
                    timestamp: nowIso,
                    userName: user.name,
                    action: 'Periksa & setujui data → Siap',
                    oldValue: t.ocr.nominal ? `Rp${t.ocr.nominal}` : 'Kosong',
                    newValue: `Rp${updates.nominal}`,
                  },
                ],
              }
            : t
        )
      );
      pushToast('success', `${target.buyerName} disetujui (Siap).`);
      return { ok: true };
    },
    [accounts, authToken, currentUser, gasUrl, isLiveBackend, pushToast, transactions]
  );

  const updateTransactionDetails = useCallback(
    async (
      id: string,
      expectedVersion: number,
      updates: {
        buyerName: string;
        pairCount: number;
        discountAmount: number;
        shippingIncludedAmount: number;
        shippingSeparateAmount: number;
      }
    ): Promise<{ ok: boolean; error?: string }> => {
      const target = transactions.find((t) => t.id === id);
      if (!target) return { ok: false, error: 'Transaksi tidak ditemukan.' };

      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'updateDetails',
            token: authToken,
            id,
            expectedVersion,
            ...updates,
          });
          setIsSyncing(false);
          if (!res.ok) return { ok: false, error: res.error ?? 'Gagal menyimpan.' };
        } catch (err) {
          setIsSyncing(false);
          return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
        }
      } else if (target.version !== expectedVersion) {
        return {
          ok: false,
          error: 'Konflik data: transaksi diubah orang lain. Muat ulang dulu.',
        };
      }

      const nowIso = new Date().toISOString();
      const user = currentUser ?? accounts[0];

      setTransactions((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                updatedAt: nowIso,
                version: t.version + 1,
                buyerName: updates.buyerName.trim() || t.buyerName,
                pairCount: Math.max(1, Math.round(updates.pairCount)),
                discountAmount: Math.max(0, updates.discountAmount),
                shippingIncludedAmount:
                  t.shippingType === 'termasuk' ? Math.max(0, updates.shippingIncludedAmount) : 0,
                shippingSeparateAmount:
                  t.shippingType === 'terpisah' ? Math.max(0, updates.shippingSeparateAmount) : 0,
                history: [
                  ...t.history,
                  {
                    id: `hist-${Date.now()}`,
                    timestamp: nowIso,
                    userName: user.name,
                    action: 'Ubah rincian transaksi',
                    oldValue: `${t.buyerName} (${t.pairCount} psg)`,
                    newValue: `${updates.buyerName} (${updates.pairCount} psg)`,
                  },
                ],
              }
            : t
        )
      );
      pushToast('success', 'Perubahan transaksi disimpan.');
      return { ok: true };
    },
    [accounts, authToken, currentUser, gasUrl, isLiveBackend, pushToast, transactions]
  );

  const cancelTransaction = useCallback(
    async (
      id: string,
      expectedVersion: number,
      reason = 'Dibatalkan operator'
    ): Promise<{ ok: boolean; error?: string }> => {
      const target = transactions.find((t) => t.id === id);
      if (!target) return { ok: false, error: 'Transaksi tidak ditemukan.' };

      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'cancelTransaction',
            token: authToken,
            id,
            expectedVersion,
            reason,
          });
          setIsSyncing(false);
          if (!res.ok) return { ok: false, error: res.error ?? 'Gagal membatalkan.' };
        } catch (err) {
          setIsSyncing(false);
          return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
        }
      } else if (target.version !== expectedVersion) {
        return { ok: false, error: 'Data berubah. Muat ulang sebelum membatalkan.' };
      }

      const nowIso = new Date().toISOString();
      const user = currentUser ?? accounts[0];

      setTransactions((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                updatedAt: nowIso,
                version: t.version + 1,
                dataStatus: 'Dibatalkan',
                fulfillmentStage: 'Selesai',
                history: [
                  ...t.history,
                  {
                    id: `hist-${Date.now()}`,
                    timestamp: nowIso,
                    userName: user.name,
                    action: `Batalkan transaksi: ${reason}`,
                    oldValue: t.dataStatus,
                    newValue: 'Dibatalkan',
                  },
                ],
              }
            : t
        )
      );
      pushToast('warning', `Transaksi ${target.buyerName} dibatalkan.`);
      return { ok: true };
    },
    [accounts, authToken, currentUser, gasUrl, isLiveBackend, pushToast, transactions]
  );

  const markFundsReceived = useCallback(
    async (id: string, targetField: 'main' | 'shipping' | 'settlement') => {
      if (currentUser?.role !== 'admin') {
        pushToast('error', 'Hanya Admin yang dapat menandai dana masuk.');
        return;
      }

      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'markFunds',
            token: authToken,
            id,
            target: targetField,
          });
          setIsSyncing(false);
          if (!res.ok) {
            pushToast('error', res.error ?? 'Gagal memperbarui status dana.');
            return;
          }
        } catch (err) {
          setIsSyncing(false);
          pushToast('error', err instanceof Error ? err.message : 'Koneksi gagal.');
          return;
        }
      }

      const nowIso = new Date().toISOString();
      setTransactions((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          const isMain = targetField === 'main';
          const isShipping = targetField === 'shipping';
          const isSettlement = targetField === 'settlement';
          return {
            ...t,
            updatedAt: nowIso,
            version: t.version + 1,
            fundsStatus: isMain ? 'Dana sudah masuk' : t.fundsStatus,
            shippingFundsStatus: isShipping ? 'Dana sudah masuk' : t.shippingFundsStatus,
            settlementFundsStatus: isSettlement ? 'Dana sudah masuk' : t.settlementFundsStatus,
            history: [
              ...t.history,
              {
                id: `hist-${Date.now()}`,
                timestamp: nowIso,
                userName: currentUser.name,
                action: isMain
                  ? 'Tandai Dana sudah masuk (pembayaran utama)'
                  : isSettlement
                  ? 'Tandai Dana sudah masuk (pelunasan DP)'
                  : 'Tandai Dana sudah masuk (ongkir terpisah)',
                oldValue: 'Belum dicek',
                newValue: 'Dana sudah masuk',
              },
            ],
          };
        })
      );
      pushToast('success', 'Status dana diperbarui: Dana sudah masuk.');
    },
    [authToken, currentUser, gasUrl, isLiveBackend, pushToast]
  );

  const attachSeparateShippingProof = useCallback(
    async (id: string, amount: number, proof: ImageAttachment) => {
      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'attachShipping',
            token: authToken,
            id,
            amount,
            proof,
          });
          setIsSyncing(false);
          if (!res.ok) {
            pushToast('error', res.error ?? 'Gagal mengunggah bukti ongkir.');
            return;
          }
        } catch (err) {
          setIsSyncing(false);
          pushToast('error', err instanceof Error ? err.message : 'Koneksi gagal.');
          return;
        }
      }

      const nowIso = new Date().toISOString();
      const user = currentUser ?? accounts[0];
      setTransactions((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          return {
            ...t,
            updatedAt: nowIso,
            version: t.version + 1,
            shippingSeparateAmount: amount,
            shippingStatus: 'Lengkap',
            shippingProof: proof,
            fulfillmentStage: t.dataStatus === 'Siap' ? 'Kemas' : t.fulfillmentStage,
            history: [
              ...t.history,
              {
                id: `hist-${Date.now()}`,
                timestamp: nowIso,
                userName: user.name,
                action: `Lengkapi bukti ongkir terpisah (Rp${amount})`,
                oldValue: t.shippingStatus,
                newValue: 'Lengkap',
              },
            ],
          };
        })
      );
      pushToast('success', 'Bukti ongkir menyusul berhasil ditambahkan.');
    },
    [accounts, authToken, currentUser, gasUrl, isLiveBackend, pushToast]
  );

  const attachSettlementProof = useCallback(
    async (id: string, amount: number, proof: ImageAttachment) => {
      let paidAt = new Date().toISOString();
      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi<{ ok: boolean; settlementPaidAt?: string; error?: string }>(
            gasUrl,
            {
              action: 'attachSettlement',
              token: authToken,
              id,
              amount,
              proof,
            }
          );
          setIsSyncing(false);
          if (!res.ok) {
            pushToast('error', res.error ?? 'Gagal mengunggah bukti pelunasan.');
            return;
          }
          if (res.settlementPaidAt) paidAt = res.settlementPaidAt;
        } catch (err) {
          setIsSyncing(false);
          pushToast('error', err instanceof Error ? err.message : 'Koneksi gagal.');
          return;
        }
      }

      const user = currentUser ?? accounts[0];
      setTransactions((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          return {
            ...t,
            updatedAt: paidAt,
            version: t.version + 1,
            settlementAmount: amount,
            settlementProof: proof,
            settlementFundsStatus: 'Belum dicek',
            settlementPaidAt: paidAt,
            fulfillmentStage: t.dataStatus === 'Siap' ? 'Kemas' : t.fulfillmentStage,
            history: [
              ...t.history,
              {
                id: `hist-${Date.now()}`,
                timestamp: paidAt,
                userName: user.name,
                action: `Upload bukti pelunasan DP (Rp${amount})`,
                oldValue: 'Belum lunas',
                newValue: 'Lunas',
              },
            ],
          };
        })
      );
      pushToast('success', 'Bukti pelunasan berhasil disimpan. Transaksi siap dikemas.');
    },
    [accounts, authToken, currentUser, gasUrl, isLiveBackend, pushToast]
  );

  const updateFulfillmentStage = useCallback(
    async (id: string, stage: FulfillmentStage, trackingNumber?: string, holdReason?: string) => {
      const cleanHoldReason = stage === 'Hold' ? holdReason?.trim() || undefined : undefined;
      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'updateFulfillment',
            token: authToken,
            id,
            stage,
            trackingNumber,
            holdReason: cleanHoldReason ?? '',
          });
          setIsSyncing(false);
          if (!res.ok) {
            pushToast('error', res.error ?? 'Gagal memperbarui pengiriman.');
            return;
          }
        } catch (err) {
          setIsSyncing(false);
          pushToast('error', err instanceof Error ? err.message : 'Koneksi gagal.');
          return;
        }
      }

      const nowIso = new Date().toISOString();
      const user = currentUser ?? accounts[0];
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                updatedAt: nowIso,
                version: t.version + 1,
                fulfillmentStage: stage,
                trackingNumber: trackingNumber !== undefined ? trackingNumber : t.trackingNumber,
                holdReason: cleanHoldReason,
                history: [
                  ...t.history,
                  {
                    id: `hist-${Date.now()}`,
                    timestamp: nowIso,
                    userName: user.name,
                    action: cleanHoldReason
                      ? `Ubah tahap pengiriman → ${stage} (Alasan: ${cleanHoldReason})`
                      : `Ubah tahap pengiriman → ${stage}`,
                    oldValue: t.fulfillmentStage,
                    newValue: stage,
                  },
                ],
              }
            : t
        )
      );
      pushToast(
        'info',
        cleanHoldReason
          ? `Pengiriman di-Hold: ${cleanHoldReason}`
          : `Status pengiriman diubah ke ${stage}.`
      );
    },
    [accounts, authToken, currentUser, gasUrl, isLiveBackend, pushToast]
  );

  const visibleExpenses = useMemo(() => {
    if (currentUser?.role !== 'admin' && currentUser?.role !== 'atasan') return [];
    if (isLiveBackend || viewSessionId === 'ALL') return expenses;
    return expenses.filter((e) => e.sessionId === viewSessionId);
  }, [currentUser?.role, expenses, isLiveBackend, viewSessionId]);

  const totalExpenses = useMemo(
    () => visibleExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [visibleExpenses]
  );

  const createExpense = useCallback(
    async (input: CreateExpenseInput): Promise<{ ok: boolean; error?: string }> => {
      if (currentUser?.role !== 'admin' && currentUser?.role !== 'atasan') {
        return { ok: false, error: 'Hanya Admin & Atasan yang dapat mencatat pengeluaran.' };
      }
      const cleanDesc = input.description.trim();
      const amount = Math.max(0, Number(input.amount || 0));
      if (!cleanDesc || amount <= 0) {
        return { ok: false, error: 'Keterangan dan nominal pengeluaran wajib diisi (> Rp0).' };
      }

      const localId = `EXP-TMP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = new Date().toISOString();

      const newExp: Expense = {
        id: localId,
        sessionId: session.id,
        createdAt: nowIso,
        createdById: currentUser.id,
        createdByName: currentUser.name,
        category: input.category,
        description: cleanDesc,
        amount,
        note: input.note?.trim() || undefined,
        proof: input.proof,
      };
      setExpenses((prev) => [newExp, ...prev]);

      if (!isLiveBackend || !authToken) {
        pushToast('success', `Pengeluaran "${cleanDesc}" tersimpan.`);
        return { ok: true };
      }

      // Live mode: unggah di latar belakang agar form langsung siap untuk input berikutnya
      pushToast('success', `Pengeluaran "${cleanDesc}" masuk antrean. Mengunggah di latar belakang…`);
      setUploadCount((c) => c + 1);

      void (async () => {
        try {
          const res = await callGasApi<{
            ok: boolean;
            id?: string;
            createdAt?: string;
            driveFileId?: string;
            error?: string;
          }>(gasUrl, {
            action: 'createExpense',
            token: authToken,
            sessionId: session.id,
            category: input.category,
            description: cleanDesc,
            amount,
            note: input.note?.trim() ?? '',
            proof: input.proof,
          });
          if (!res.ok || !res.id) {
            setExpenses((prev) => prev.filter((e) => e.id !== localId));
            pushToast('error', `Gagal upload pengeluaran "${cleanDesc}": ${res.error ?? 'Error server'}`);
            return;
          }
          setExpenses((prev) =>
            prev.map((e) =>
              e.id === localId
                ? {
                    ...e,
                    id: res.id!,
                    createdAt: res.createdAt || e.createdAt,
                  }
                : e
            )
          );
        } catch (err) {
          setExpenses((prev) => prev.filter((e) => e.id !== localId));
          pushToast(
            'error',
            `Gagal upload pengeluaran "${cleanDesc}": ${err instanceof Error ? err.message : 'Koneksi gagal.'}`
          );
        } finally {
          setUploadCount((c) => Math.max(0, c - 1));
        }
      })();

      return { ok: true };
    },
    [authToken, currentUser, gasUrl, isLiveBackend, pushToast, session.id]
  );

  const deleteExpense = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      if (currentUser?.role !== 'admin' && currentUser?.role !== 'atasan') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'deleteExpense',
            token: authToken,
            id,
          });
          setIsSyncing(false);
          if (!res.ok) return { ok: false, error: res.error ?? 'Gagal menghapus pengeluaran.' };
        } catch (err) {
          setIsSyncing(false);
          return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
        }
      }
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      pushToast('info', 'Catatan pengeluaran dihapus.');
      return { ok: true };
    },
    [authToken, currentUser?.role, gasUrl, isLiveBackend, pushToast]
  );

  const stockSummary = useMemo<StockSummary>(() => {
    if (isLiveBackend && serverStockSummary) {
      return serverStockSummary;
    }
    const totalIn = stockEntries.reduce((sum, e) => sum + (Number(e.quantity) || 0), 0);
    const totalSoldGlobal = transactions
      .filter((t) => t.dataStatus !== 'Dibatalkan')
      .reduce((sum, t) => sum + (Number(t.pairCount) || 1), 0);
    return {
      totalIn,
      totalSoldGlobal,
      remainingStock: totalIn - totalSoldGlobal,
    };
  }, [isLiveBackend, serverStockSummary, stockEntries, transactions]);

  const createStockEntry = useCallback(
    async (input: CreateStockInput): Promise<{ ok: boolean; error?: string }> => {
      if (currentUser?.role !== 'admin' && currentUser?.role !== 'atasan') {
        return { ok: false, error: 'Akses ditolak. Hanya Admin & Atasan yang dapat mengelola stok.' };
      }
      const rawQty = Number(input.quantity || 0);
      const qty = input.type === 'masuk' ? Math.abs(rawQty) : rawQty;
      if (!qty || Number.isNaN(qty)) {
        return { ok: false, error: 'Jumlah stok harus diisi (tidak boleh 0).' };
      }

      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi<{
            ok: boolean;
            entry?: StockEntry;
            stockSummary?: StockSummary;
            error?: string;
          }>(gasUrl, {
            action: 'createStockEntry',
            token: authToken,
            type: input.type,
            quantity: qty,
            note: input.note?.trim() ?? '',
          });
          setIsSyncing(false);
          if (!res.ok || !res.entry) {
            return { ok: false, error: res.error ?? 'Gagal menyimpan catatan stok.' };
          }
          setStockEntries((prev) => [res.entry!, ...prev]);
          if (res.stockSummary) setServerStockSummary(res.stockSummary);
          pushToast('success', `Stok ${input.type === 'masuk' ? 'masuk' : 'koreksi'} (${qty > 0 ? `+${qty}` : qty} psg) tersimpan.`);
          return { ok: true };
        } catch (err) {
          setIsSyncing(false);
          return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
        }
      }

      const newEntry: StockEntry = {
        id: `STK-${Date.now()}`,
        createdAt: new Date().toISOString(),
        createdById: currentUser.id,
        createdByName: currentUser.name,
        type: input.type,
        quantity: qty,
        note: input.note?.trim() || undefined,
      };
      setStockEntries((prev) => [newEntry, ...prev]);
      pushToast('success', `Stok ${input.type === 'masuk' ? 'masuk' : 'koreksi'} (${qty > 0 ? `+${qty}` : qty} psg) tersimpan.`);
      return { ok: true };
    },
    [authToken, currentUser, gasUrl, isLiveBackend, pushToast]
  );

  const deleteStockEntry = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      if (currentUser?.role !== 'admin' && currentUser?.role !== 'atasan') {
        return { ok: false, error: 'Akses ditolak.' };
      }
      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi<{ ok: boolean; stockSummary?: StockSummary; error?: string }>(
            gasUrl,
            {
              action: 'deleteStockEntry',
              token: authToken,
              id,
            }
          );
          setIsSyncing(false);
          if (!res.ok) return { ok: false, error: res.error ?? 'Gagal menghapus catatan stok.' };
          if (res.stockSummary) setServerStockSummary(res.stockSummary);
        } catch (err) {
          setIsSyncing(false);
          return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
        }
      }
      setStockEntries((prev) => prev.filter((s) => s.id !== id));
      pushToast('info', 'Catatan stok dihapus.');
      return { ok: true };
    },
    [authToken, currentUser?.role, gasUrl, isLiveBackend, pushToast]
  );

  const visibleTransactions = useMemo(() => {
    if (isLiveBackend || viewSessionId === 'ALL') return transactions;
    return transactions.filter((t) => t.sessionId === viewSessionId);
  }, [isLiveBackend, transactions, viewSessionId]);

  const summary = useMemo(
    () => calculateReportSummary(visibleTransactions, accounts),
    [visibleTransactions, accounts]
  );

  const closeSessionAndSaveReport = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
    shareUrl?: string;
  }> => {
    if (currentUser?.role !== 'admin') {
      return { ok: false, error: 'Hanya Admin yang berhak menutup penjualan.' };
    }
    if (summary.pendingCheckCount > 0 || summary.processingCount > 0) {
      return {
        ok: false,
        error: `Masih ada ${summary.pendingCheckCount + summary.processingCount} transaksi Diproses/Perlu dicek.`,
      };
    }

    const nowIso = new Date().toISOString();
    const nextMinor = session.reportVersions.length;
    const versionNumber = `v1.${nextMinor}`;
    const baseUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://duwikachek.github.io/kasir/';
    const shareUrl = `${baseUrl}?sesi=${session.number}&v=${versionNumber}`;
    const readyIds = transactions.filter((t) => t.dataStatus === 'Siap').map((t) => t.id);

    if (isLiveBackend && authToken) {
      try {
        setIsSyncing(true);
        const res = await callGasApi(gasUrl, {
          action: 'closeSession',
          token: authToken,
          versionNumber,
          transactionIds: readyIds,
          summary,
          shareUrl,
        });
        setIsSyncing(false);
        if (!res.ok) return { ok: false, error: res.error ?? 'Gagal menutup sesi.' };
      } catch (err) {
        setIsSyncing(false);
        return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
      }
    }

    setSession((prev) => ({
      ...prev,
      status: 'Ditutup',
      closedAt: nowIso,
      reportVersions: [
        ...prev.reportVersions,
        {
          versionNumber,
          createdAt: nowIso,
          createdBy: currentUser.name,
          summary,
          transactionIds: readyIds,
          shareUrl,
        },
      ],
    }));

    pushToast('success', `Sesi #${session.number} ditutup. Rekap ${versionNumber} tersimpan.`);
    return { ok: true, shareUrl };
  }, [
    authToken,
    currentUser,
    gasUrl,
    isLiveBackend,
    pushToast,
    session.number,
    session.reportVersions.length,
    summary,
    transactions,
  ]);

  const openNewSession = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (currentUser?.role !== 'admin') {
      return { ok: false, error: 'Hanya Admin yang berhak membuka sesi baru.' };
    }
    if (session.status !== 'Ditutup') {
      return { ok: false, error: 'Sesi saat ini masih aktif. Tutup sesi terlebih dahulu.' };
    }

    const nextNumber = session.number + 1;
    const nowIso = new Date().toISOString();

    if (isLiveBackend && authToken) {
      try {
        setIsSyncing(true);
        const res = await callGasApi(gasUrl, {
          action: 'openNewSession',
          token: authToken,
        });
        setIsSyncing(false);
        if (!res.ok) return { ok: false, error: res.error ?? 'Gagal membuka sesi baru.' };
        const newSesi = res.session as { id: string; number: number; openedAt: string };
        setSession({
          id: newSesi.id,
          number: newSesi.number,
          openedAt: newSesi.openedAt,
          status: 'Aktif',
          reportVersions: [],
        });
        setTransactions([]);
        pushToast('success', `Sesi #${newSesi.number} dibuka. Siap mencatat penjualan baru!`);
        setRoute('input');
        return { ok: true };
      } catch (err) {
        setIsSyncing(false);
        return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
      }
    }

    // Demo mode: buka sesi baru lokal
    const newSess: SalesSession = {
      id: `sesi-${nextNumber}`,
      number: nextNumber,
      openedAt: nowIso,
      status: 'Aktif',
      reportVersions: [],
    };
    setSession(newSess);
    setSessions((prev) => [
      newSess,
      ...prev.map((s) => ({ ...s, status: 'Ditutup' as const })),
    ]);
    viewSessionIdRef.current = newSess.id;
    setViewSessionId(newSess.id);
    pushToast('success', `Sesi #${nextNumber} dibuka. Siap mencatat penjualan baru!`);
    setRoute('input');
    return { ok: true };
  }, [authToken, currentUser, gasUrl, isLiveBackend, pushToast, session.number, session.status]);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setAccounts(SEED_ACCOUNTS);
    setAdminUsers(SEED_ACCOUNTS);
    setSession(SEED_SESSION);
    setTransactions(SEED_TRANSACTIONS);
    setFailedAttempts({});
    pushToast('info', 'Data demo dikembalikan ke kondisi awal.');
  }, [pushToast]);

  const fetchAdminUsers = useCallback(async () => {
    if (currentUser?.role !== 'admin') return;
    if (!isLiveBackend || !authToken) {
      setAdminUsers(accounts);
      return;
    }
    try {
      setIsSyncing(true);
      const res = await callGasApi(gasUrl, { action: 'listUsers', token: authToken });
      setIsSyncing(false);
      if (res.ok && Array.isArray(res.users)) {
        setAdminUsers(res.users as UserAccount[]);
      } else {
        pushToast('error', res.error ?? 'Gagal memuat daftar pengguna.');
      }
    } catch (err) {
      setIsSyncing(false);
      pushToast('error', err instanceof Error ? err.message : 'Koneksi gagal.');
    }
  }, [accounts, authToken, currentUser?.role, gasUrl, isLiveBackend, pushToast]);

  const createUserAccount = useCallback(
    async (input: {
      username: string;
      name: string;
      pin: string;
      role: UserRole;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (currentUser?.role !== 'admin') {
        return { ok: false, error: 'Hanya Admin yang dapat menambah pengguna.' };
      }
      const cleanUsername = input.username.trim().toLowerCase();
      const cleanName = input.name.trim();
      const cleanPin = input.pin.trim();
      if (!cleanUsername || !cleanName) {
        return { ok: false, error: 'Username dan nama tampilan wajib diisi.' };
      }
      if (!/^\d{6}$/.test(cleanPin)) {
        return { ok: false, error: 'PIN harus tepat 6 digit angka.' };
      }

      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'createUser',
            token: authToken,
            username: cleanUsername,
            name: cleanName,
            pin: cleanPin,
            role: input.role,
          });
          setIsSyncing(false);
          if (!res.ok) return { ok: false, error: res.error ?? 'Gagal menambah pengguna.' };
          const created = res.user as UserAccount;
          setAdminUsers((prev) => [...prev, created]);
          pushToast('success', `Pengguna @${created.username} ditambahkan.`);
          return { ok: true };
        } catch (err) {
          setIsSyncing(false);
          return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
        }
      }

      if (accounts.some((a) => a.username.toLowerCase() === cleanUsername)) {
        return { ok: false, error: `Username "${cleanUsername}" sudah terdaftar.` };
      }
      const newAcc: UserAccount = {
        id: `usr-${Date.now()}`,
        username: cleanUsername,
        name: cleanName,
        pin: cleanPin,
        role: input.role,
        active: true,
        failedAttempts: 0,
      };
      setAccounts((prev) => [...prev, newAcc]);
      setAdminUsers((prev) => [...prev, newAcc]);
      pushToast('success', `Pengguna @${newAcc.username} ditambahkan.`);
      return { ok: true };
    },
    [accounts, authToken, currentUser?.role, gasUrl, isLiveBackend, pushToast]
  );

  const toggleUserActive = useCallback(
    async (id: string, active: boolean): Promise<{ ok: boolean; error?: string }> => {
      if (currentUser?.role !== 'admin') {
        return { ok: false, error: 'Hanya Admin yang dapat mengubah status pengguna.' };
      }
      if (id === currentUser.id) {
        return { ok: false, error: 'Tidak bisa menonaktifkan akun sendiri.' };
      }

      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'toggleUserActive',
            token: authToken,
            id,
            active,
          });
          setIsSyncing(false);
          if (!res.ok) return { ok: false, error: res.error ?? 'Gagal mengubah status.' };
        } catch (err) {
          setIsSyncing(false);
          return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
        }
      }

      const updater = (list: UserAccount[]) =>
        list.map((u) =>
          u.id === id ? { ...u, active, failedAttempts: active ? 0 : u.failedAttempts } : u
        );
      setAccounts(updater);
      setAdminUsers(updater);
      pushToast('info', active ? 'Pengguna diaktifkan kembali.' : 'Pengguna dinonaktifkan.');
      return { ok: true };
    },
    [authToken, currentUser?.id, currentUser?.role, gasUrl, isLiveBackend, pushToast]
  );

  const resetUserPin = useCallback(
    async (id: string, newPin: string): Promise<{ ok: boolean; error?: string }> => {
      if (currentUser?.role !== 'admin') {
        return { ok: false, error: 'Hanya Admin yang dapat mereset PIN.' };
      }
      const cleanPin = newPin.trim();
      if (!/^\d{6}$/.test(cleanPin)) {
        return { ok: false, error: 'PIN baru harus tepat 6 digit angka.' };
      }

      if (isLiveBackend && authToken) {
        try {
          setIsSyncing(true);
          const res = await callGasApi(gasUrl, {
            action: 'resetUserPin',
            token: authToken,
            id,
            newPin: cleanPin,
          });
          setIsSyncing(false);
          if (!res.ok) return { ok: false, error: res.error ?? 'Gagal mereset PIN.' };
        } catch (err) {
          setIsSyncing(false);
          return { ok: false, error: err instanceof Error ? err.message : 'Koneksi gagal.' };
        }
      }

      const updater = (list: UserAccount[]) =>
        list.map((u) => (u.id === id ? { ...u, pin: cleanPin, failedAttempts: 0 } : u));
      setAccounts(updater);
      setAdminUsers(updater);
      setFailedAttempts((prev) => {
        const next = { ...prev };
        const target = accounts.find((a) => a.id === id);
        if (target) delete next[target.username];
        return next;
      });
      pushToast('success', 'PIN berhasil diperbarui & kunci dibuka.');
      return { ok: true };
    },
    [accounts, authToken, currentUser?.role, gasUrl, isLiveBackend, pushToast]
  );

  const syncOfflineQueue = useCallback(async () => {
    if (isFlushingQueueRef.current || !isLiveBackend || !authToken || !gasUrl) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const items = await getAllOfflineQueue();
    setOfflineQueueCount(items.length);
    if (items.length === 0) return;

    isFlushingQueueRef.current = true;
    setUploadCount((c) => c + 1);

    try {
      for (const item of items) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) break;
        try {
          const uploadRes = await callGasApi<{
            ok: boolean;
            id?: string;
            error?: string;
            code?: string;
          }>(gasUrl, {
            action: 'createTransaction',
            token: authToken,
            sessionId: item.sessionId,
            clientRequestId: item.input.clientRequestId,
            buyerName: item.input.buyerName.trim(),
            pairCount: item.input.pairCount,
            shippingType: item.input.shippingType,
            shippingIncludedAmount:
              item.input.shippingType === 'termasuk' ? item.input.shippingIncludedAmount : 0,
            shippingSeparateAmount:
              item.input.shippingType === 'terpisah' ? item.input.shippingSeparateAmount : 0,
            discountAmount: item.input.discountAmount,
            paymentProof: item.input.paymentProof,
            shoePhotos: item.input.shoePhotos,
            shippingProof: item.input.shippingProof,
            paymentType: item.input.paymentType ?? 'lunas',
            agreedTotalAmount: item.input.agreedTotalAmount ?? 0,
            dpAmount: item.input.dpAmount ?? 0,
            settlementDueDate: item.input.settlementDueDate ?? '',
            note: item.input.note?.trim() ?? '',
          });

          if (!uploadRes.ok || !uploadRes.id) {
            if (uploadRes.code === 'UNAUTHORIZED') {
              pushToast(
                'error',
                'Sesi login habis. Silakan login ulang untuk mengirim antrean offline.'
              );
              break;
            }
            const nextRetry = item.retryCount + 1;
            const errMsg = uploadRes.error ?? 'Gagal menyimpan ke Google Drive & Sheets.';
            if (nextRetry >= 3) {
              setTransactions((prev) =>
                prev.map((t) =>
                  t.id === item.localId
                    ? {
                        ...t,
                        pendingOfflineSync: false,
                        dataStatus: 'Perlu dicek',
                        flagReason: `Gagal sinkron offline: ${errMsg}`,
                      }
                    : t
                )
              );
              await removeOfflineQueueItem(item.localId);
              pushToast('error', `Sinkron ${item.input.buyerName} gagal: ${errMsg}`);
            } else {
              await putOfflineQueueItem({
                ...item,
                retryCount: nextRetry,
                lastError: errMsg,
              });
            }
            continue;
          }

          let ocrResult = item.ocrResult;
          if (!ocrResult) {
            try {
              ocrResult = await runBrowserOcr(
                item.localTransaction.paymentProof.name,
                item.localTransaction.buyerName,
                item.localTransaction.paymentProof.dataUrl
              );
            } catch {
              ocrResult = item.localTransaction.ocr;
            }
          }

          await finalizeUploadedTransaction(
            item.localId,
            uploadRes.id,
            ocrResult,
            gasUrl,
            authToken
          );
          await removeOfflineQueueItem(item.localId);
          const remaining = await getAllOfflineQueue();
          setOfflineQueueCount(remaining.length);
          pushToast(
            'success',
            `Sinkronisasi offline: ${item.input.buyerName} terkirim ke Google Sheets.`
          );
        } catch (err) {
          if (isLikelyNetworkError(err)) {
            break;
          }
          const errMsg = err instanceof Error ? err.message : 'Gagal mengirim antrean.';
          await putOfflineQueueItem({
            ...item,
            retryCount: item.retryCount + 1,
            lastError: errMsg,
          });
        }
      }
    } finally {
      const remaining = await getAllOfflineQueue();
      setOfflineQueueCount(remaining.length);
      isFlushingQueueRef.current = false;
      setUploadCount((c) => Math.max(0, c - 1));
    }
  }, [authToken, finalizeUploadedTransaction, gasUrl, isLiveBackend, pushToast]);

  // Listen to browser online/offline events & auto-sync queued transactions when back online
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (isLiveBackend && authToken) {
        void syncOfflineQueue();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (isLiveBackend) {
        pushToast(
          'warning',
          'Koneksi internet terputus. Input transaksi tetap bisa disimpan di antrean offline.'
        );
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [authToken, isLiveBackend, pushToast, syncOfflineQueue]);

  // Auto-flush queue on startup or periodic retry when online and items are queued
  useEffect(() => {
    if (!isLiveBackend || !authToken || !isOnline || offlineQueueCount === 0) return;
    void syncOfflineQueue();
    const timer = setInterval(() => {
      void syncOfflineQueue();
    }, 25000);
    return () => clearInterval(timer);
  }, [authToken, isLiveBackend, isOnline, offlineQueueCount, syncOfflineQueue]);

  const ocrActiveCount = useMemo(
    () => visibleTransactions.filter((t) => t.dataStatus === 'Diproses').length,
    [visibleTransactions]
  );

  const value: AppStoreValue = {
    currentUser,
    accounts,
    session,
    sessions,
    viewSessionId,
    selectViewSession,
    transactions: visibleTransactions,
    expenses: visibleExpenses,
    totalExpenses,
    createExpense,
    deleteExpense,
    stockEntries: currentUser?.role === 'admin' || currentUser?.role === 'atasan' ? stockEntries : [],
    stockSummary,
    createStockEntry,
    deleteStockEntry,
    summary,
    route,
    setRoute,
    ocrActiveCount,
    toasts,
    dismissToast,
    pushToast,
    gasUrl,
    isLiveBackend,
    isSyncing,
    isOnline,
    offlineQueueCount,
    syncOfflineQueue,
    updateGasUrl,
    refreshFromBackend,
    login,
    logout,
    createTransaction,
    approveCheckedTransaction,
    updateTransactionDetails,
    cancelTransaction,
    markFundsReceived,
    attachSeparateShippingProof,
    attachSettlementProof,
    updateFulfillmentStage,
    closeSessionAndSaveReport,
    openNewSession,
    adminUsers,
    fetchAdminUsers,
    createUserAccount,
    toggleUserActive,
    resetUserPin,
    resetDemoData,
  };

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
};

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}

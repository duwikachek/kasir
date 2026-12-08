import { Expense, SalesSession, StockEntry, StockSummary, Transaction, UserAccount } from '../types/sales';

const GAS_URL_STORAGE_KEY = 'juara_jualan_gas_url';
const GAS_TOKEN_STORAGE_KEY = 'juara_jualan_gas_token';

export function getSavedGasUrl(): string {
  const envUrl = import.meta.env?.VITE_GAS_URL as string | undefined;
  try {
    const localUrl = localStorage.getItem(GAS_URL_STORAGE_KEY);
    if (localUrl !== null) return localUrl.trim();
  } catch {
    // ignore storage errors
  }
  return (envUrl ?? '').trim();
}

export function setSavedGasUrl(url: string): void {
  try {
    localStorage.setItem(GAS_URL_STORAGE_KEY, url.trim());
  } catch {
    // ignore
  }
}

export function getSavedAuthToken(): string | null {
  try {
    return localStorage.getItem(GAS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setSavedAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(GAS_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(GAS_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export interface GasResponse<T = Record<string, unknown>> {
  ok: boolean;
  error?: string;
  code?: string;
  data?: T;
  [key: string]: unknown;
}

/**
 * Calls Google Apps Script Web App using text/plain Content-Type
 * so browsers do not send a CORS preflight OPTIONS request (which GAS does not handle).
 */
export async function callGasApi<T extends GasResponse = GasResponse>(
  gasUrl: string,
  payload: Record<string, unknown>
): Promise<T> {
  const res = await fetch(gasUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Gagal terhubung ke Google Apps Script.`);
  }

  const json = (await res.json()) as T;
  return json;
}

export async function pingGasBackend(gasUrl: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await callGasApi(gasUrl, { action: 'ping' });
    return { ok: Boolean(res.ok), error: res.error };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Koneksi gagal.',
    };
  }
}

export async function loginGasBackend(
  gasUrl: string,
  username: string,
  pin: string
): Promise<{ ok: boolean; user?: UserAccount; token?: string; error?: string }> {
  try {
    const res = await callGasApi<{
      ok: boolean;
      user?: UserAccount;
      token?: string;
      error?: string;
    }>(gasUrl, {
      action: 'login',
      username,
      pin,
    });
    return res;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghubungi server.',
    };
  }
}

export async function bootstrapGasBackend(
  gasUrl: string,
  token: string,
  sessionId?: string
): Promise<{
  ok: boolean;
  user?: UserAccount;
  session?: SalesSession;
  sessions?: SalesSession[];
  transactions?: Transaction[];
  expenses?: Expense[];
  stockSummary?: StockSummary;
  stockEntries?: StockEntry[];
  error?: string;
  code?: string;
}> {
  try {
    const res = await callGasApi<{
      ok: boolean;
      user?: UserAccount;
      session?: SalesSession;
      sessions?: SalesSession[];
      transactions?: Transaction[];
      expenses?: Expense[];
      stockSummary?: StockSummary;
      stockEntries?: StockEntry[];
      error?: string;
      code?: string;
    }>(gasUrl, {
      action: 'bootstrap',
      token,
      ...(sessionId ? { sessionId } : {}),
    });
    return res;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal memuat data dari Google Sheets.',
    };
  }
}

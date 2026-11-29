import React, { useEffect, useState } from 'react';
import { useAppStore } from '../context/AppStore';
import { pingGasBackend } from '../services/api';

export const LoginScreen: React.FC = () => {
  const { accounts, login, gasUrl, isLiveBackend, isSyncing, updateGasUrl } = useAppStore();
  const [username, setUsername] = useState('andi.penginput');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [urlInput, setUrlInput] = useState(gasUrl);
  const [pingStatus, setPingStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testingPing, setTestingPing] = useState(false);

  const handleDigit = (digit: string) => {
    setErrorMsg(null);
    setPin((prev) => (prev.length < 6 ? prev + digit : prev));
  };

  const handleBackspace = () => {
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setErrorMsg(null);
    setPin('');
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!username.trim()) {
      setErrorMsg('Isi username terlebih dahulu.');
      return;
    }
    if (pin.length < 6) {
      setErrorMsg('PIN harus 6 digit.');
      return;
    }
    const res = await login(username, pin);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal masuk.');
    }
  };

  const handleTestPing = async () => {
    const clean = urlInput.trim();
    if (!clean) {
      setPingStatus({ ok: false, text: 'Tempel URL Web App Apps Script terlebih dahulu.' });
      return;
    }
    setTestingPing(true);
    setPingStatus(null);
    const res = await pingGasBackend(clean);
    setTestingPing(false);
    setPingStatus({
      ok: res.ok,
      text: res.ok ? 'Terhubung ke Google Apps Script!' : res.error ?? 'Gagal terhubung.',
    });
  };

  // Allow physical keyboard typing for PIN when not focused on username input
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      if (target && target.tagName === 'INPUT') return;
      if (/^[0-9]$/.test(ev.key)) {
        handleDigit(ev.key);
      } else if (ev.key === 'Backspace') {
        handleBackspace();
      } else if (ev.key === 'Enter' && pin.length === 6) {
        handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="min-h-screen flex flex-col justify-between max-w-md mx-auto bg-surface px-page-margin py-gutter-xl">
      {/* Brand Header */}
      <header className="flex flex-col items-center gap-gutter-sm pt-gutter-lg text-center">
        <div className="w-12 h-12 rounded-md bg-primary-container flex items-center justify-center text-on-primary-container">
          <span
            className="material-symbols-outlined text-headline-lg"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            bolt
          </span>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Juara Jualan</h1>
          <p className="font-body text-body-md text-neutral-70">
            Masuk dengan akun &amp; PIN pribadi Anda
          </p>
        </div>
      </header>

      {/* Centered Login Card */}
      <main className="flex flex-col gap-gutter-md my-auto py-gutter-lg">
        {/* Quick Demo Account Switcher */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-neutral-70 text-center">
            Akun Demo Cepat (klik untuk isi):
          </span>
          <div className="grid grid-cols-3 gap-gutter-xs">
            {accounts.map((acc) => {
              const isSelected = username === acc.username && pin === acc.pin;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setUsername(acc.username);
                    setPin(acc.pin);
                    setErrorMsg(null);
                  }}
                  className={`px-gutter-sm py-gutter-xs rounded-DEFAULT border font-label text-label-sm transition-colors duration-state-change ${
                    isSelected
                      ? 'bg-primary-container text-on-primary-container border-primary-container'
                      : 'bg-surface-container-low text-neutral-80 border-neutral-20 hover:bg-surface-container'
                  }`}
                >
                  {acc.name} ({acc.role === 'admin' ? 'Admin' : acc.role === 'atasan' ? 'Atasan' : 'Input'})
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-gutter-lg p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
        >
          {/* Username Input */}
          <label className="flex flex-col gap-gutter-xs w-full">
            <span className="font-label text-label-md text-on-surface">Username</span>
            <input
              type="text"
              autoComplete="username"
              placeholder="Ketik username Anda"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setErrorMsg(null);
              }}
              aria-describedby="username-hint"
              className="w-full px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md placeholder:text-neutral-50 focus:border-primary-container focus:ring-1 focus:ring-primary-container focus:outline-none transition-colors duration-state-change"
            />
            <span id="username-hint" className="font-label text-label-sm text-neutral-70">
              Hak akses menyesuaikan peran (Admin, Penginput, Atasan)
            </span>
          </label>

          {/* 6-Digit PIN Display */}
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">PIN 6 digit</span>
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                className="inline-flex items-center gap-gutter-xs text-primary font-label text-label-sm hover:underline"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {showPin ? 'visibility_off' : 'visibility'}
                </span>
                <span>{showPin ? 'Sembunyikan' : 'Tampilkan'}</span>
              </button>
            </div>

            <div className="grid grid-cols-6 gap-gutter-sm" role="group" aria-label="Masukkan 6 digit PIN">
              {Array.from({ length: 6 }).map((_, idx) => {
                const ch = pin[idx];
                return (
                  <div
                    key={idx}
                    className={`h-12 rounded-DEFAULT bg-surface-container-lowest border flex items-center justify-center font-mono text-mono-lg tabular-nums transition-colors duration-state-change ${
                      ch
                        ? 'border-primary-container text-on-surface'
                        : 'border-neutral-20 text-neutral-50'
                    }`}
                  >
                    {ch ? (showPin ? ch : '•') : ''}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-sm text-neutral-70">
                Maksimal 5 kali percobaan salah
              </span>
              <span className="font-mono text-mono-sm text-primary tabular-nums">{pin.length}/6</span>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-gutter-sm p-gutter-sm rounded-DEFAULT bg-error-container text-on-error-container font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                error
              </span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Tactile Numeric Keypad */}
          <div className="grid grid-cols-3 gap-gutter-sm" role="group" aria-label="Papan angka PIN">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="h-12 rounded-DEFAULT bg-surface-container-high text-on-surface font-mono text-mono-lg hover:bg-surface-container-highest active:scale-95 transition-all duration-state-change"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={handleClear}
              className="h-12 rounded-DEFAULT bg-surface-container-lowest border border-neutral-20 text-neutral-70 font-label text-label-md hover:text-on-surface active:scale-95 transition-all duration-state-change"
            >
              Hapus
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-12 rounded-DEFAULT bg-surface-container-high text-on-surface font-mono text-mono-lg hover:bg-surface-container-highest active:scale-95 transition-all duration-state-change"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Hapus satu digit"
              className="h-12 rounded-DEFAULT bg-surface-container-lowest border border-neutral-20 text-on-surface flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all duration-state-change"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                backspace
              </span>
            </button>
          </div>

          {/* Primary Submit CTA */}
          <button
            type="submit"
            disabled={isSyncing}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-lg rounded-md bg-primary-container text-on-primary-container font-label text-label-lg hover:bg-primary active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-all duration-state-change disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              login
            </span>
            <span>{isSyncing ? 'Menghubungkan...' : 'Masuk ke Sesi Aktif'}</span>
          </button>
        </form>

        {/* Backend Connection Settings */}
        <div className="flex flex-col gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20">
          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            className="flex items-center justify-between w-full font-label text-label-md text-on-surface"
          >
            <span className="inline-flex items-center gap-gutter-xs">
              <span
                className={`inline-block w-2 h-2 rounded-full ${
                  isLiveBackend ? 'bg-success' : 'bg-warning'
                }`}
              />
              <span>
                {isLiveBackend ? 'Backend: Google Sheets Aktif' : 'Backend: Mode Demo Lokal'}
              </span>
            </span>
            <span className="material-symbols-outlined text-title-md text-neutral-70" aria-hidden="true">
              {showSettings ? 'expand_less' : 'settings'}
            </span>
          </button>

          {showSettings && (
            <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-neutral-20">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-neutral-70">
                  URL Web App Google Apps Script
                </span>
                <input
                  type="url"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    setPingStatus(null);
                  }}
                  className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-sm placeholder:text-neutral-50 focus:border-primary-container focus:outline-none"
                />
              </label>

              {pingStatus && (
                <p
                  className={`font-label text-label-sm ${
                    pingStatus.ok ? 'text-success' : 'text-error'
                  }`}
                >
                  {pingStatus.text}
                </p>
              )}

              <div className="grid grid-cols-3 gap-gutter-xs">
                <button
                  type="button"
                  onClick={handleTestPing}
                  disabled={testingPing}
                  className="py-gutter-xs px-gutter-sm rounded-DEFAULT bg-surface-container-high text-on-surface border border-neutral-20 font-label text-label-sm hover:bg-surface-container-highest"
                >
                  {testingPing ? 'Menguji...' : 'Uji Koneksi'}
                </button>
                <button
                  type="button"
                  onClick={() => updateGasUrl(urlInput)}
                  className="py-gutter-xs px-gutter-sm rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-sm hover:bg-primary"
                >
                  Simpan URL
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUrlInput('');
                    setPingStatus(null);
                    updateGasUrl('');
                  }}
                  className="py-gutter-xs px-gutter-sm rounded-DEFAULT bg-surface-container text-neutral-80 border border-neutral-20 font-label text-label-sm hover:bg-surface-container-high"
                >
                  Mode Demo
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="text-center pb-gutter-sm">
        <p className="font-label text-label-sm text-neutral-70">
          Lupa PIN? Hubungi Admin toko untuk reset akses.
        </p>
      </footer>
    </div>
  );
};

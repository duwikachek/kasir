import React, { useEffect, useState } from 'react';
import { useAppStore } from '../context/AppStore';

export const LoginScreen: React.FC = () => {
  const { login, isSyncing } = useAppStore();
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
        <div className="w-56 rounded-md bg-black border border-neutral-20 overflow-hidden shadow-sm">
          <img
            src="./logo.jpg"
            alt="Juara Sepatu Leather Boots"
            className="w-full h-auto object-contain"
          />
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
      </main>

      <footer className="text-center pb-gutter-sm">
        <p className="font-label text-label-sm text-neutral-70">
          Lupa PIN? Hubungi Admin toko untuk reset akses.
        </p>
      </footer>
    </div>
  );
};

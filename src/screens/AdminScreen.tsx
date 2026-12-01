import React, { useEffect, useState } from 'react';
import { Badge } from '../components/Badge';
import { useAppStore } from '../context/AppStore';
import { pingGasBackend } from '../services/api';
import { UserAccount, UserRole } from '../types/sales';

export function isMainAdminUser(user: Pick<UserAccount, 'id' | 'username' | 'name' | 'role'> | null | undefined): boolean {
  if (!user || user.role !== 'admin') return false;
  const nameLower = user.name.trim().toLowerCase();
  const unameLower = user.username.trim().toLowerCase();
  return (
    nameLower === 'dian' ||
    unameLower === 'dian' ||
    unameLower === 'dian.admin' ||
    user.id === 'usr-dian'
  );
}

const ROLE_OPTIONS: Array<{ value: UserRole; label: string; desc: string }> = [
  {
    value: 'penginput',
    label: 'Penginput',
    desc: 'Bisa input transaksi baru, cek & edit data',
  },
  {
    value: 'admin',
    label: 'Admin',
    desc: 'Semua akses + tandai dana masuk, tutup sesi & kelola akun',
  },
  {
    value: 'atasan',
    label: 'Atasan',
    desc: 'Hanya lihat Laporan & Bukti transaksi (read-only)',
  },
];

export const AdminScreen: React.FC = () => {
  const {
    currentUser,
    adminUsers,
    isSyncing,
    gasUrl,
    isLiveBackend,
    updateGasUrl,
    setRoute,
    fetchAdminUsers,
    createUserAccount,
    toggleUserActive,
    resetUserPin,
    pushToast,
  } = useAppStore();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [role, setRole] = useState<UserRole>('penginput');
  const [submitting, setSubmitting] = useState(false);

  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [newPinInput, setNewPinInput] = useState('');

  const [showBackend, setShowBackend] = useState(false);
  const [urlInput, setUrlInput] = useState(gasUrl);
  const [pingStatus, setPingStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testingPing, setTestingPing] = useState(false);

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      void fetchAdminUsers();
    }
  }, [currentUser?.role, fetchAdminUsers]);

  if (currentUser?.role !== 'admin') {
    return (
      <div className="p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20 text-center">
        <p className="font-body text-body-md text-neutral-70">
          Halaman ini hanya dapat diakses oleh Admin.
        </p>
      </div>
    );
  }

  const mainAdmin = isMainAdminUser(currentUser);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createUserAccount({ username, name, pin, role });
    setSubmitting(false);
    if (!res.ok) {
      pushToast('error', res.error ?? 'Gagal menambah pengguna.');
      return;
    }
    setName('');
    setUsername('');
    setPin('');
    setRole('penginput');
  };

  const handleResetPinSubmit = async (id: string) => {
    const res = await resetUserPin(id, newPinInput);
    if (!res.ok) {
      pushToast('error', res.error ?? 'Gagal mereset PIN.');
      return;
    }
    setResetTargetId(null);
    setNewPinInput('');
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

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setRoute('input')}
            aria-label="Kembali"
            className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-surface-container-high text-on-surface hover:bg-surface-container-highest transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <div className="flex flex-col">
            <div className="flex items-center gap-gutter-xs">
              <h1 className="font-headline text-title-lg text-on-surface leading-tight">
                Panel Admin
              </h1>
              {mainAdmin && <Badge variant="primary">Admin Utama</Badge>}
            </div>
            <span className="font-label text-label-sm text-neutral-70">
              Kelola akun, PIN &amp; peran pengguna
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void fetchAdminUsers()}
          disabled={isSyncing}
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container border border-neutral-20 font-label text-label-sm text-on-surface hover:bg-surface-container-high disabled:opacity-50"
        >
          <span
            className={`material-symbols-outlined text-body-md ${isSyncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          >
            refresh
          </span>
          <span>Muat ulang</span>
        </button>
      </div>

      {/* Form Tambah Pengguna (Khusus Admin Utama: Dian) */}
      {mainAdmin && (
      <section
        aria-labelledby="section-tambah-user"
        className="flex flex-col gap-gutter-md p-gutter-lg rounded-md bg-surface-container-low border border-neutral-20"
      >
        <div className="flex items-center gap-gutter-xs">
          <span className="material-symbols-outlined text-primary-container text-title-lg" aria-hidden="true">
            person_add
          </span>
          <h2 id="section-tambah-user" className="font-title text-title-md text-on-surface">
            Tambah Pengguna Baru
          </h2>
        </div>

        <form onSubmit={handleCreate} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="admin-name" className="font-label text-label-sm text-neutral-70">
              Nama Tampilan
            </label>
            <input
              id="admin-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Rina"
              className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-neutral-20 text-on-surface font-body text-body-md focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="admin-username" className="font-label text-label-sm text-neutral-70">
              Username Login (huruf kecil tanpa spasi)
            </label>
            <input
              id="admin-username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
              placeholder="Contoh: rina.penginput"
              className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-md focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="admin-pin" className="font-label text-label-sm text-neutral-70">
              PIN Masuk (6 angka)
            </label>
            <input
              id="admin-pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-lg tracking-widest focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-neutral-70">Peran / Hak Akses</span>
            <div className="flex flex-col gap-gutter-xs">
              {ROLE_OPTIONS.map((opt) => {
                const selected = role === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRole(opt.value)}
                    className={`flex flex-col items-start text-left p-gutter-sm rounded-DEFAULT border transition-colors duration-state-change ${
                      selected
                        ? 'bg-surface-container-high border-primary-container'
                        : 'bg-surface-container-lowest border-neutral-20 hover:bg-surface-container'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-title text-title-sm text-on-surface">{opt.label}</span>
                      {selected && (
                        <span className="material-symbols-outlined text-primary-container text-body-lg" aria-hidden="true">
                          check_circle
                        </span>
                      )}
                    </div>
                    <span className="font-label text-label-sm text-neutral-70">{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !name.trim() || !username.trim() || pin.length !== 6}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md bg-primary-container text-on-primary-container font-label text-label-lg hover:bg-primary active:scale-95 transition-all duration-state-change disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>{submitting ? 'Menyimpan…' : 'Tambah Pengguna'}</span>
          </button>
        </form>
      </section>
      )}

      {/* Daftar Pengguna */}
      <section
        aria-labelledby="section-daftar-user"
        className="flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <h2 id="section-daftar-user" className="font-title text-title-md text-on-surface">
            Daftar Pengguna ({adminUsers.length})
          </h2>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          {adminUsers.map((u) => {
            const isSelf = u.id === currentUser.id;
            const isLocked = (u.failedAttempts ?? 0) >= 5;
            const isResetting = resetTargetId === u.id;

            return (
              <div
                key={u.id}
                className="flex flex-col gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-gutter-xs flex-wrap">
                      <span className="font-title text-title-sm text-on-surface">{u.name}</span>
                      {isSelf && <Badge variant="primary">Anda</Badge>}
                    </div>
                    <span className="font-mono text-mono-sm text-neutral-70 truncate">
                      @{u.username}
                    </span>
                  </div>

                  <div className="flex items-center gap-gutter-xs shrink-0">
                    <Badge variant={u.role === 'admin' ? 'warning' : 'neutral'}>
                      {u.role}
                    </Badge>
                    <Badge variant={!u.active ? 'error' : isLocked ? 'warning' : 'success'}>
                      {!u.active ? 'Nonaktif' : isLocked ? 'Terkunci' : 'Aktif'}
                    </Badge>
                  </div>
                </div>

                {isResetting ? (
                  <div className="flex items-center gap-gutter-xs pt-gutter-xs border-t border-neutral-20">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={newPinInput}
                      onChange={(e) =>
                        setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="PIN baru 6 digit"
                      className="flex-1 px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container-lowest border border-neutral-20 text-on-surface font-mono text-mono-sm"
                    />
                    <button
                      type="button"
                      disabled={newPinInput.length !== 6}
                      onClick={() => void handleResetPinSubmit(u.id)}
                      className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-primary-container text-on-primary-container font-label text-label-sm disabled:opacity-50"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(null);
                        setNewPinInput('');
                      }}
                      className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container-high text-neutral-70 font-label text-label-sm"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-end gap-gutter-xs pt-gutter-xs border-t border-neutral-20">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(u.id);
                        setNewPinInput('');
                      }}
                      className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container border border-neutral-20 font-label text-label-sm text-on-surface hover:bg-surface-container-high"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        key
                      </span>
                      <span>Reset PIN</span>
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => void toggleUserActive(u.id, !u.active)}
                        className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT border font-label text-label-sm ${
                          u.active
                            ? 'bg-surface-container border-neutral-20 text-error hover:bg-surface-container-high'
                            : 'bg-surface-container border-neutral-20 text-success hover:bg-surface-container-high'
                        }`}
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          {u.active ? 'person_off' : 'person_check'}
                        </span>
                        <span>{u.active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Pengaturan Koneksi Backend (Khusus Admin Utama: Dian) */}
      {mainAdmin && (
      <section
        aria-labelledby="section-backend-settings"
        className="flex flex-col gap-gutter-sm p-gutter-md rounded-md bg-surface-container-low border border-neutral-20"
      >
        <button
          type="button"
          onClick={() => setShowBackend((s) => !s)}
          className="flex items-center justify-between w-full font-label text-label-md text-on-surface"
        >
          <span id="section-backend-settings" className="inline-flex items-center gap-gutter-xs">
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
            {showBackend ? 'expand_less' : 'settings'}
          </span>
        </button>

        {showBackend && (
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
      </section>
      )}
    </div>
  );
};

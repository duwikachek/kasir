import React from 'react';
import { useAppStore } from '../context/AppStore';
import { AppRoute } from '../types/sales';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: string;
  badgeCount?: number;
}

export const BottomNav: React.FC = () => {
  const { currentUser, route, setRoute, summary } = useAppStore();

  if (!currentUser) return null;

  // Atasan only views Laporan & Transaksi (read-only)
  if (currentUser.role === 'atasan') {
    const bossItems: NavItem[] = [
      { id: 'laporan', label: 'Laporan', icon: 'analytics' },
      { id: 'pengeluaran', label: 'Pengeluaran', icon: 'payments' },
      { id: 'transaksi', label: 'Bukti & Transaksi', icon: 'receipt_long' },
    ];
    return (
      <nav
        aria-label="Navigasi atasan"
        className="fixed bottom-0 left-0 right-0 z-30 max-w-md mx-auto bg-surface-container-lowest border-t border-neutral-20 px-gutter-xs py-gutter-xs"
      >
        <ul className="grid grid-cols-3 items-center">
          {bossItems.map((item) => {
            const active = route === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setRoute(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs transition-colors duration-state-change ${
                    active ? 'text-primary-container' : 'text-neutral-70 hover:text-on-surface'
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-headline-md"
                    style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="font-label text-label-sm">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  const isAdmin = currentUser.role === 'admin';
  const items: NavItem[] = [
    { id: 'input', label: 'Input', icon: 'add_box' },
    { id: 'transaksi', label: 'Transaksi', icon: 'receipt_long' },
    {
      id: 'perlu-dicek',
      label: 'Perlu dicek',
      icon: 'fact_check',
      badgeCount: summary.pendingCheckCount,
    },
    { id: 'pengiriman', label: 'Pengiriman', icon: 'local_shipping' },
    ...(isAdmin ? [{ id: 'pengeluaran' as AppRoute, label: 'Keluar', icon: 'payments' }] : []),
    { id: 'laporan', label: 'Laporan', icon: 'analytics' },
  ];

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-30 max-w-md mx-auto bg-surface-container-lowest border-t border-neutral-20 px-gutter-xs py-gutter-xs"
    >
      <ul className={`grid ${isAdmin ? 'grid-cols-6' : 'grid-cols-5'} items-center`}>
        {items.map((item) => {
          const active =
            route === item.id || (item.id === 'laporan' && route === 'tutup-penjualan');
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setRoute(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full relative flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs transition-colors duration-state-change ${
                  active ? 'text-primary-container' : 'text-neutral-70 hover:text-on-surface'
                }`}
              >
                <div className="relative inline-flex">
                  <span
                    className="material-symbols-outlined text-headline-md"
                    style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span
                      aria-label={`${item.badgeCount} perlu dicek`}
                      className="absolute -top-1 -right-2.5 inline-flex items-center justify-center min-w-5 h-5 px-gutter-xs rounded-full bg-primary-container text-on-primary-container font-mono text-label-sm tabular-nums"
                    >
                      {item.badgeCount}
                    </span>
                  )}
                </div>
                <span className="font-label text-label-sm">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

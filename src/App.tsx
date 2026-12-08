import React from 'react';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { ToastContainer } from './components/ToastContainer';
import { AppStoreProvider, useAppStore } from './context/AppStore';
import { AdminScreen } from './screens/AdminScreen';
import { InputScreen } from './screens/InputScreen';
import { LaporanScreen } from './screens/LaporanScreen';
import { LoginScreen } from './screens/LoginScreen';
import { PengeluaranScreen } from './screens/PengeluaranScreen';
import { PengirimanScreen } from './screens/PengirimanScreen';
import { PerluDicekScreen } from './screens/PerluDicekScreen';
import { StokScreen } from './screens/StokScreen';
import { TransaksiScreen } from './screens/TransaksiScreen';
import { TutupPenjualanScreen } from './screens/TutupPenjualanScreen';

const AppShell: React.FC = () => {
  const { currentUser, route } = useAppStore();

  if (!currentUser) {
    return (
      <>
        <ToastContainer />
        <LoginScreen />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto bg-surface">
      <AppHeader />
      <ToastContainer />
      <main className="flex-1 px-page-margin pt-gutter-lg pb-28">
        {route === 'input' && <InputScreen />}
        {route === 'transaksi' && <TransaksiScreen />}
        {route === 'perlu-dicek' && <PerluDicekScreen />}
        {route === 'pengiriman' && <PengirimanScreen />}
        {route === 'pengeluaran' && <PengeluaranScreen />}
        {route === 'stok' && <StokScreen />}
        {route === 'laporan' && <LaporanScreen />}
        {route === 'tutup-penjualan' && <TutupPenjualanScreen />}
        {route === 'admin' && <AdminScreen />}
      </main>
      <BottomNav />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AppStoreProvider>
      <AppShell />
    </AppStoreProvider>
  );
};

export default App;

# Panduan Setup Backend Gratis (Google Apps Script + Sheets + Drive)

Backend ini 100% gratis menggunakan akun Google Anda (Google Sheets sebagai database, Google Drive privat untuk bukti & foto sepatu, dan Google Apps Script sebagai API).

## Langkah 1: Siapkan Google Spreadsheet
1. Buka [Google Sheets](https://sheets.google.com) dengan akun Google khusus usaha Anda.
2. Buat spreadsheet baru, beri nama misalnya **Database Juara Jualan**.
3. Klik menu **Extensions → Apps Script**.

## Langkah 2: Pasang Kode `Code.gs`
1. Hapus isi default `Code.gs` di editor Apps Script.
2. Salin seluruh isi file [Code.gs](file:///c:/ai/Project/kasir_juara/backend/Code.gs) dan tempel ke editor Apps Script, lalu tekan **Save** (`Ctrl+S`).
3. Di toolbar atas editor Apps Script, pilih fungsi **`setupSpreadsheet`** lalu klik **Run**.
4. Saat diminta izin (*Authorization required*), klik **Review permissions → Pilih akun → Advanced → Go to ... (unsafe) → Allow**.
5. Setelah selesai, cek Google Spreadsheet Anda: 6 tab (`Transaksi`, `File`, `Sesi`, `Versi Laporan`, `Pengguna`, `Riwayat`) dan folder Drive privat **`Juara Jualan - Bukti & Foto`** otomatis terbuat.

## Langkah 3: Deploy sebagai Web App
1. Di Apps Script, klik **Deploy → New deployment**.
2. Pada ikon gear (*Select type*), pilih **Web app**.
3. Isi konfigurasi:
   - **Description**: `Juara Jualan API v1`
   - **Execute as**: **Me** (akun pemilik spreadsheet/Drive)
   - **Who has access**: **Anyone** *(keamanan tetap dijaga lewat login Username + PIN & token HMAC di `Code.gs`, sementara Sheets & Drive tetap privat)*
4. Klik **Deploy**, lalu salin **Web app URL** (`https://script.google.com/macros/s/.../exec`).

## Langkah 4: Hubungkan ke Frontend Juara Jualan
Anda bisa menghubungkannya dengan salah satu dari 2 cara:
- **Cara cepat di UI**: Pada layar **Masuk (Login)**, klik **"Pengaturan Koneksi Backend"** lalu tempel **Web app URL** Anda.
- **Cara permanen (`.env`)**: Buat file `.env` di root proyek dengan isi:
  ```env
  VITE_GAS_URL=https://script.google.com/macros/s/ISI_URL_ANDA/exec
  ```

## Akun Default Setelah Setup
Ubah PIN default di tab `Pengguna` (gunakan hash SHA-256 atau tambah user lewat Admin):
- **Admin**: `asrul.pengiriman` · PIN `112233`
- **Penginput**: `vinay.admin` · PIN `123456`
- **Atasan**: `juarasepatu` · PIN `050608`

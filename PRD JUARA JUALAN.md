# PRD: Web App Penjualan Sepatu Thrift

Nov 29, 2026 · @santri

## 1. Latar belakang dan tujuan

Web app ini membuat penjual cukup mengunggah bukti transfer, mengisi nama dan jumlah sepatu, lalu mengunggah foto sepatu. Sistem membaca bukti, menyimpan data ke spreadsheet, dan menyusun laporan.

Saat ini penjual menginput ratusan penjualan sehari, menghitung rekap, lalu mengirim bukti ke atasan satu per satu lewat WhatsApp.

**Target awal (usulan):**

- Input satu transaksi selesai dalam 30 detik atau kurang, di luar waktu unggah.
- Jumlah sepatu, total, dan harga rata-rata terhitung otomatis.
- Atasan menerima satu laporan berisi semua bukti.

**Pengguna:** 2–3 penginput dan atasan. Admin (penjual utama) juga menginput, memeriksa, dan menutup penjualan. Penginput lain menginput dan memeriksa. Atasan hanya melihat laporan dan sudah setuju link laporan menggantikan kiriman bukti satu per satu.

**Di luar versi pertama:** sambungan ke WhatsApp, rekam atau unggah video, cek mutasi rekening otomatis, dan stok barang.

## 2. Alur kerja

&#91;embedded content: alur kerja penjualan\]

1. Penginput mengunggah satu bukti pembayaran (ditambah bukti ongkir jika terpisah), mengisi nama pembeli, jumlah sepatu, dan pilihan ongkir, serta mengunggah foto sepatu.
2. Setelah **Simpan** dan unggahan berhasil, form kosong kembali.
3. OCR gratis di browser membaca bukti di latar belakang, selama web app tetap terbuka.
4. Data yang meragukan masuk **Perlu dicek**. Transaksi batal tidak dihitung.
5. Admin mencocokkan dana dengan mutasi rekening, lalu menandai **Dana sudah masuk**.
6. Admin menutup penjualan dan membagikan satu link laporan ke atasan.

## 3. Fitur dan aturan

### Form input

| Isian | Wajib | Aturan |
| --- | --- | --- |
| Bukti pembayaran | Ya | 1 gambar per transaksi |
| Nama pembeli | Ya | Diketik penginput; terpisah dari nama pengirim di bukti |
| Jumlah sepatu (pasang) | Ya | Angka bulat, minimal 1, awalnya 1 |
| Foto sepatu terjual | Ya | Minimal 1 foto, bisa lebih dari 1; dari kamera atau galeri |
| Jenis ongkir | Ya | Pilih Termasuk, Terpisah, atau Tanpa ongkir; tidak ada pilihan awal |
| Nilai ongkir termasuk | Jika Termasuk | Lebih dari Rp0; bagian ongkir di dalam bukti pembayaran |
| Bukti dan nominal ongkir terpisah | Jika Terpisah | 1 gambar, nominal lebih dari Rp0; boleh menyusul |
| Potongan harga (Rp) | Tidak | Awalnya Rp0; hanya dicatat jika nominal transfer sudah dipotong |

### Halaman

| Halaman | Isi dan fungsi |
| --- | --- |
| Masuk | Login per orang; hak akses admin, penginput, dan atasan berbeda |
| Input | Form, pratinjau gambar, status unggah, tombol Simpan |
| Transaksi | Cari nama, filter status, lihat bukti dan foto, ubah, batalkan |
| Perlu dicek | Gambar bukti di samping data yang bisa diperbaiki, lalu disetujui |
| Laporan | Ringkasan, filter tanggal, daftar transaksi, link bukti dan foto |
| Tutup penjualan | Pemeriksaan akhir, rekap tersimpan, link untuk atasan |

### Aturan sistem

- Transaksi masuk **Perlu dicek** jika nominal, tanggal, atau penerima tidak terbaca atau meragukan. Ini juga berlaku jika OCR gagal membaca, penerima tidak cocok, atau status transfer tidak menunjukkan berhasil.
- Transaksi juga ditandai jika file bukti atau nomor referensinya sudah pernah dipakai. Ongkir termasuk yang melebihi nominal ditandai pula. Cek ganda juga berlaku untuk bukti ongkir.
- Data yang tidak ada di bukti dibiarkan kosong. Sistem tidak boleh menebak.
- Pemeriksaan sistem tidak membuktikan keaslian bukti atau masuknya dana. Status **Dana sudah masuk** ditandai admin setelah mengecek mutasi.
- Jika unggahan gagal, isian tetap ada dan bisa dikirim ulang tanpa membuat transaksi ganda.
- Perubahan dan pembatalan dicatat beserta waktu dan nilai lamanya.

### Ongkir terpisah

- Jika bukti ongkir belum ada, transaksi tetap bisa disimpan dengan status **Ongkir menyusul**.
- Bukti yang menyusul ditambahkan ke transaksi yang sama, sehingga jumlah sepatu tidak terhitung dua kali.
- Bukti ongkir dibaca dan diperiksa seperti bukti pembayaran. Jika meragukan, ongkirnya berstatus perlu dicek dan belum dijumlahkan.
- Ongkir menyusul atau perlu dicek tidak menahan penjualan sepatu yang sudah **Siap**.
- Dana tiap bukti dicocokkan sendiri-sendiri dengan mutasi.

### Beberapa penginput

- Setiap orang punya akun sendiri, dan nama penginput tercatat otomatis.
- Semua penginput memakai sesi penjualan yang sama. Cek data ganda berlaku untuk semua akun.
- Jika dua orang mengubah transaksi yang sama, perubahan dari data lama ditolak dan harus dimuat ulang.
- Hanya admin yang menandai dana masuk, menutup sesi, dan mengelola akun.
- Laporan menampilkan jumlah transaksi dan sepatu per penginput.

### Perhitungan laporan

Rekap hanya menghitung transaksi berstatus **Siap**.

- Jumlah terjual = total pasang
- Total diterima menurut bukti = total bukti pembayaran + total bukti ongkir terpisah yang lolos cek
- Total ongkir = ongkir termasuk + ongkir terpisah yang lolos cek
- Penjualan sepatu = total bukti pembayaran − ongkir termasuk
- Harga rata-rata per pasang = penjualan sepatu ÷ jumlah terjual
- Total potongan harga ditampilkan terpisah. Nilainya tidak dikurangkan lagi karena nominal transfer dianggap sudah dipotong.

Contoh: 3 transaksi berisi 4 pasang. Bukti pembayaran berjumlah Rp430.000, termasuk ongkir Rp30.000, setelah potongan harga Rp15.000. Ada juga ongkir terpisah Rp20.000. Total diterima Rp450.000, total ongkir Rp50.000, dan penjualan sepatu Rp400.000. Rata-ratanya Rp100.000 per pasang. Jika belum ada sepatu terjual, rata-rata ditampilkan sebagai tanda strip.

### Tutup penjualan

- Setiap sesi penjualan memuat transaksi sejak dibuka sampai ditutup, termasuk jika melewati tengah malam.
- Sesi tidak bisa ditutup selama ada transaksi yang masih diproses atau perlu dicek.
- Jika ada dana belum dicek atau ongkir yang belum lengkap, sistem memberi peringatan dan laporan menampilkannya. Bukti ongkir yang menyusul setelah penutupan membuat versi laporan baru.
- Koreksi setelah penutupan membuat versi laporan baru; versi lama tetap tersimpan.
- Atasan membuka link dengan login dan hanya bisa melihat.

## 4. Data dan teknis

Google Sheets menjadi database, sedangkan file gambar disimpan di Google Drive.

| Tab spreadsheet | Kolom utama |
| --- | --- |
| Transaksi | ID transaksi, ID sesi, waktu input, nama penginput, nama pembeli, jumlah pasang, jenis ongkir, ongkir termasuk, ongkir terpisah, potongan harga, status ongkir, status dana ongkir, data bukti ongkir (tanggal, referensi, penerima), nominal, tanggal dan jam transfer, nama pengirim, nama penerima, bank/e-wallet asal dan tujuan, nomor referensi, status transfer di bukti, status data, status dana, alasan perlu dicek |
| File | ID file, ID transaksi, jenis (bukti pembayaran, bukti ongkir, atau foto sepatu), status arsip atau hapus, link Drive, sidik file untuk cek ganda |
| Sesi | ID sesi, waktu buka dan tutup |
| Versi Laporan | ID sesi, nomor versi, waktu dibuat, salinan data transaksi, total, link laporan |
| Pengguna | ID pengguna, nama, data login yang diamankan, peran, status aktif |
| Riwayat | Waktu, pengguna, ID transaksi atau sesi, nilai lama, nilai baru |

**Status data:** Diproses, Perlu dicek, Siap, Dibatalkan.

**Status dana:** Belum dicek, Dana sudah masuk. Statusnya terpisah dari status data.

**Komponen (usulan):**

- Web app yang nyaman dipakai di HP.
- Google Apps Script untuk server, penulisan ke Sheets, dan penyimpanan ke Drive.
- OCR di browser, dengan Tesseract.js sebagai kandidat. Gambar tidak dikirim ke layanan AI tambahan, dan tidak perlu API key AI.

**Kebutuhan non-fungsional:**

- Spreadsheet dan folder Drive tidak dibuka untuk publik. Akses gambar mengikuti hak akses pengguna.
- Penulisan data secara bersamaan tidak boleh menimpa atau menggandakan baris.
- Sistem harus sanggup menerima ratusan transaksi sehari. Kuota, kecepatan, biaya, dan ruang Drive diperiksa sebelum teknologi dipilih.
- Jika halaman ditutup saat OCR berjalan, transaksi tetap Diproses dan bisa dibaca ulang atau diisi manual.
- Aplikasi memberi tahu jika koneksi terputus atau antrean gagal, dan menyediakan tombol coba lagi.
- Perubahan data dilakukan lewat web app, bukan langsung di spreadsheet.

### Batasan versi gratis

- **Akurasi:** bank dan e-wallet bermacam-macam, sehingga OCR belum tentu cocok untuk semua format. Jika hasil uji kurang baik, nominal diisi manual dan dicek terhadap gambar.
- **AI gratis:** paket gratis Gemini API tidak dipakai. [Ketentuannya](https://ai.google.dev/gemini-api/terms) melarang pengiriman data pribadi atau sensitif, dan datanya dapat ditinjau manusia.
- **Login:** dalam mode "jalankan sebagai pemilik", Apps Script [tidak selalu memberi email pengguna](https://developers.google.com/apps-script/reference/base/session). Metode login diuji pada tahap pertama; kandidatnya username dan PIN dengan batas percobaan.
- **Kuota:** Apps Script punya [batas pemakaian](https://developers.google.com/apps-script/guides/services/quotas) yang dapat berubah, sehingga uji beban tetap diperlukan.
- **Penyimpanan:** akun Google mendapat [hingga 15 GB gratis](https://support.google.com/googleone/answer/9004014), dibagi dengan Gmail dan Google Photos. Disarankan memakai akun khusus usaha.

**Perkiraan ruang (asumsi):** dengan 300 transaksi sehari, 2 gambar per transaksi, dan 200 KB per gambar, 30 hari jualan memakai sekitar 3,6 GB. Pada 500 transaksi sehari, sekitar 6 GB. Bukti ongkir terpisah, foto tambahan, atau gambar yang lebih besar menambah pemakaian.

**Masa simpan:** bukti dan foto bisa dibuka lewat web app selama 30 hari sejak diunggah. Data transaksi dan angka laporan di spreadsheet tetap disimpan.

**Cara membersihkan (usulan):** admin diingatkan sebelum file jatuh tempo, bisa mengunduh arsip, lalu mengonfirmasi penghapusan permanen. File tidak dihapus tanpa konfirmasi, sehingga tetap memakai ruang sampai dikonfirmasi. Setelah dihapus, laporan menampilkan keterangan bahwa gambar sudah tidak tersedia. Gambar dikompres tanpa membuat tulisan sulit dibaca, dengan sidik file dibuat sebelum kompresi dan tetap disimpan untuk cek ganda. Admin juga diperingatkan saat ruang terpakai 80%.

## 5. Kriteria uji, tahapan, dan pertanyaan terbuka

### Kriteria diterima

- [ ] Transaksi tidak bisa disimpan tanpa bukti, nama, jumlah sepatu, dan foto.
- [ ] Satu transaksi yang dikirim ulang setelah koneksi gagal hanya tercatat sekali.
- [ ] Bukti atau nomor referensi yang dipakai dua kali ditandai.
- [ ] Contoh 4 pasang di bagian perhitungan menghasilkan rata-rata Rp100.000.
- [ ] Transaksi batal dan perlu dicek tidak masuk rekap.
- [ ] Atasan bisa melihat laporan dan bukti, tetapi tidak bisa mengubahnya.
- [ ] Pada uji 30–50 bukti, nominal yang salah tidak lolos sebagai Siap. Hasilnya dibandingkan satu per satu.
- [ ] Uji beban dengan ratusan transaksi tidak menghasilkan data hilang atau ganda.

* [ ] Tiga pengguna bisa menginput bersamaan tanpa data hilang, ganda, atau tertimpa.
* [ ] Form tidak bisa disimpan sebelum pilihan ongkir diisi.

- [ ] Bukti ongkir yang menyusul tidak menambah jumlah transaksi atau sepatu.
- [ ] Contoh perhitungan menghasilkan total diterima Rp450.000 dan rata-rata Rp100.000; potongan tidak dikurangkan dua kali.
- [ ] File yang lewat 30 hari bisa dibersihkan admin tanpa menghapus data transaksi.

Uji sampel tidak menjamin OCR selalu benar. Pencocokan dengan mutasi rekening tetap diperlukan.

### Tahapan

1. **Dasar:** login, form, simpan ke Drive dan Sheets, daftar transaksi, cek file ganda, riwayat. Nominal dan data bukti diisi lewat halaman Perlu dicek.
2. **Otomatis:** pembacaan bukti dengan OCR, uji berbagai bank dan e-wallet, aturan pemeriksaan, cek nomor referensi.
3. **Laporan:** ringkasan, tutup penjualan, versi laporan, akses atasan.
4. **Uji coba:** pakai data contoh, lalu jalankan berdampingan dengan cara lama sampai hasilnya cocok.

### Pertanyaan terbuka

- Apakah nominal transfer selalu sudah dikurangi potongan harga? PRD ini menganggap ya.
- Setelah 30 hari, apakah gambar perlu diarsipkan dulu atau cukup dihapus?

### Sudah diputuskan

- Nama yang diketik adalah nama pembeli.
- Nominal transfer ada yang termasuk ongkir dan ada yang tidak.
- Satu transaksi memakai satu bukti pembayaran, ditambah satu bukti ongkir jika ditransfer terpisah. DP, pelunasan bertahap, dan COD tidak dicakup versi pertama.
- Bank dan e-wallet yang dipakai bermacam-macam.
- Atasan setuju memakai link laporan.
- Ada 2–3 penginput.
- Solusi harus gratis.

* Bukti dan foto harus bisa dibuka selama 1 bulan (ditetapkan 30 hari).
* Selain ongkir, ada potongan harga.
* Ongkir yang ditransfer terpisah dicatat.
* Hak akses admin sudah sesuai.

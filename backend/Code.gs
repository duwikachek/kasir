/**
 * Juara Jualan — Backend Google Apps Script (Sheets + Drive)
 * Gratis, privat, mendukung multi-penginput dengan LockService & cek ganda.
 *
 * Cara pasang singkat:
 * 1. Buat Google Spreadsheet baru -> Extensions -> Apps Script.
 * 2. Tempel seluruh isi file ini ke Code.gs.
 * 3. Jalankan fungsi `setupSpreadsheet` sekali untuk membuat 6 tab & akun awal.
 * 4. Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone).
 * 5. Salin URL Web App ke frontend Juara Jualan.
 */

var CONFIG = {
  DRIVE_FOLDER_NAME: 'Juara Jualan - Bukti & Foto',
  MAX_PIN_ATTEMPTS: 5,
  RETENTION_DAYS: 30,
};

var TABS = {
  TRANSAKSI: 'Transaksi',
  FILE: 'File',
  SESI: 'Sesi',
  VERSI: 'Versi Laporan',
  PENGGUNA: 'Pengguna',
  RIWAYAT: 'Riwayat',
  DASHBOARD: 'Dashboard',
  PENGELUARAN: 'Pengeluaran',
  STOK: 'Stok',
};

// ============================================================================
// 1. SETUP AWAL (Jalankan sekali dari editor Apps Script)
// ============================================================================

function setupSpreadsheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  ensureSheet_(ss, TABS.TRANSAKSI, [
    'ID transaksi',
    'ID sesi',
    'Waktu input',
    'Waktu update',
    'Versi',
    'ID penginput',
    'Nama penginput',
    'Nama pembeli',
    'Jumlah pasang',
    'Jenis ongkir',
    'Ongkir termasuk',
    'Ongkir terpisah',
    'Status ongkir',
    'Status dana ongkir',
    'Data bukti ongkir',
    'Nominal',
    'Tanggal dan jam transfer',
    'Nama pengirim',
    'Nama penerima',
    'Bank/e-wallet asal',
    'Bank/e-wallet tujuan',
    'Nomor referensi',
    'Status transfer di bukti',
    'Status data',
    'Status dana',
    'Alasan perlu dicek',
    'Tahap pengiriman',
    'Nomor resi',
    'Client Request ID',
    'Jenis bayar',
    'Total kesepakatan',
    'Nominal DP',
    'Jatuh tempo DP',
    'Nominal pelunasan',
    'Status dana pelunasan',
    'Waktu pelunasan',
    'Alasan hold',
    'Potongan harga',
    'Catatan / Note',
  ]);

  ensureSheet_(ss, TABS.FILE, [
    'ID file',
    'ID transaksi',
    'Jenis',
    'Nama file',
    'Status arsip/hapus',
    'Link Drive',
    'Drive File ID',
    'Sidik file',
    'Waktu dibuat',
  ]);

  var sesiSheet = ensureSheet_(ss, TABS.SESI, [
    'ID sesi',
    'Nomor sesi',
    'Waktu buka',
    'Waktu tutup',
    'Status',
  ]);
  if (sesiSheet.getLastRow() === 1) {
    sesiSheet.appendRow(['sesi-1', 1, nowWibIso_(), '', 'Aktif']);
  }

  ensureSheet_(ss, TABS.VERSI, [
    'ID sesi',
    'Nomor versi',
    'Waktu dibuat',
    'Dibuat oleh',
    'Salinan data transaksi',
    'Total',
    'Link laporan',
  ]);

  var userSheet = ensureSheet_(ss, TABS.PENGGUNA, [
    'ID pengguna',
    'Username',
    'Nama',
    'PIN hash',
    'Peran',
    'Status aktif',
    'Percobaan salah',
  ]);
  if (userSheet.getLastRow() === 1) {
    // Akun default sesuai PRD: 1 Admin, 1 Penginput, 1 Atasan (ubah PIN setelah setup!)
    userSheet.appendRow([
      'usr-asrul',
      'asrul.pengiriman',
      'Asrul',
      hashPin_('112233'),
      'admin',
      true,
      0,
    ]);
    userSheet.appendRow([
      'usr-vinay',
      'vinay.admin',
      'Vinay',
      hashPin_('123456'),
      'penginput',
      true,
      0,
    ]);
    userSheet.appendRow([
      'usr-juarasepatu',
      'juarasepatu',
      'Juara Sepatu',
      hashPin_('050608'),
      'atasan',
      true,
      0,
    ]);
  }

  ensureSheet_(ss, TABS.RIWAYAT, [
    'ID riwayat',
    'Waktu',
    'Pengguna',
    'ID transaksi/sesi',
    'Aksi',
    'Nilai lama',
    'Nilai baru',
  ]);

  ensureExpenseSheet_(ss);
  ensureStockSheet_(ss);

  getOrCreateDriveFolder_();
  var rootFolder = getOrCreateDriveFolder_();
  getOrCreateSubfolder_(rootFolder, 'Bukti Pembayaran');
  getOrCreateSubfolder_(rootFolder, 'Foto Sepatu');
  getOrCreateSubfolder_(rootFolder, 'Bukti Ongkir');
  getOrCreateSubfolder_(rootFolder, 'Bukti Pengeluaran');
  setupDashboard();
  Logger.log('Setup Juara Jualan selesai: tab, Dashboard & folder Drive siap.');
}

function ensureExpenseSheet_(ss) {
  return ensureSheet_(ss, TABS.PENGELUARAN, [
    'ID pengeluaran',
    'ID sesi',
    'Waktu input',
    'ID penginput',
    'Nama penginput',
    'Kategori',
    'Keterangan',
    'Nominal',
    'Catatan',
    'Drive File ID',
    'Nama file',
  ]);
}

function ensureStockSheet_(ss) {
  return ensureSheet_(ss, TABS.STOK, [
    'ID stok',
    'Waktu',
    'ID penginput',
    'Nama penginput',
    'Jenis',
    'Jumlah',
    'Catatan',
  ]);
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getOrCreateDriveFolder_() {
  var folders = DriveApp.getFoldersByName(CONFIG.DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  // Privat secara default (tidak dibuka ke publik)
  return DriveApp.createFolder(CONFIG.DRIVE_FOLDER_NAME);
}

var DRIVE_SUBFOLDER_MAP = {
  'bukti pembayaran': 'Bukti Pembayaran',
  'bukti pelunasan': 'Bukti Pembayaran',
  'foto sepatu': 'Foto Sepatu',
  'bukti ongkir': 'Bukti Ongkir',
  'bukti pengeluaran': 'Bukti Pengeluaran',
};

function getOrCreateSubfolder_(parentFolder, name, cache) {
  if (cache && cache[name]) {
    return cache[name];
  }
  var folders = parentFolder.getFoldersByName(name);
  var sub = folders.hasNext() ? folders.next() : parentFolder.createFolder(name);
  if (cache) {
    cache[name] = sub;
  }
  return sub;
}

/**
 * Opsional: jalankan sekali dari editor Apps Script untuk memindahkan
 * file lama yang tercatat di tab `File` ke masing-masing subfolder.
 */
function organizeExistingDriveFiles() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.FILE);
  if (!sheet || sheet.getLastRow() <= 1) return;

  var rootFolder = getOrCreateDriveFolder_();
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues();
  var moved = 0;

  for (var i = 0; i < rows.length; i++) {
    var jenis = String(rows[i][2] || '').trim();
    var status = String(rows[i][4] || '').trim();
    var fileId = String(rows[i][6] || '').trim();
    var subName = DRIVE_SUBFOLDER_MAP[jenis];
    if (!fileId || !subName || status === 'Terhapus') continue;

    try {
      var file = DriveApp.getFileById(fileId);
      var targetFolder = getOrCreateSubfolder_(rootFolder, subName);
      file.moveTo(targetFolder);
      moved++;
    } catch (err) {
      Logger.log('Lewati file ' + fileId + ': ' + err);
    }
  }
  Logger.log('Berhasil merapikan ' + moved + ' file ke subfolder.');
}

// ============================================================================
// 2. HTTP ENTRYPOINTS (doGet / doPost)
// ============================================================================

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'ping';
  if (action === 'ping') {
    return jsonResponse_({ ok: true, service: 'Juara Jualan GAS Backend', time: nowWibIso_() });
  }
  if (action === 'image' && e.parameter.fileId) {
    return servePrivateImage_(e.parameter.fileId, e.parameter.token);
  }
  return jsonResponse_({ ok: false, error: 'Aksi GET tidak dikenal.' });
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = body.action;

    if (action === 'ping') {
      return jsonResponse_({ ok: true, service: 'Juara Jualan GAS Backend' });
    }
    if (action === 'login') {
      return jsonResponse_(handleLogin_(body));
    }

    // Semua aksi selain login wajib menyertakan token sesi pengguna yang valid
    var user = verifyToken_(body.token);
    if (!user) {
      return jsonResponse_({ ok: false, error: 'Sesi login tidak valid atau kedaluwarsa.', code: 'UNAUTHORIZED' });
    }

    switch (action) {
      case 'bootstrap':
        return jsonResponse_(handleBootstrap_(user, body));
      case 'createTransaction':
        return jsonResponse_(withLock_(function () { return handleCreateTransaction_(user, body); }));
      case 'updateOcrAndStatus':
        return jsonResponse_(withLock_(function () { return handleUpdateOcrAndStatus_(user, body); }));
      case 'approveChecked':
        return jsonResponse_(withLock_(function () { return handleApproveChecked_(user, body); }));
      case 'updateDetails':
        return jsonResponse_(withLock_(function () { return handleUpdateDetails_(user, body); }));
      case 'cancelTransaction':
        return jsonResponse_(withLock_(function () { return handleCancelTransaction_(user, body); }));
      case 'markFunds':
        return jsonResponse_(withLock_(function () { return handleMarkFunds_(user, body); }));
      case 'attachShipping':
        return jsonResponse_(withLock_(function () { return handleAttachShipping_(user, body); }));
      case 'attachSettlement':
        return jsonResponse_(withLock_(function () { return handleAttachSettlement_(user, body); }));
      case 'updateFulfillment':
        return jsonResponse_(withLock_(function () { return handleUpdateFulfillment_(user, body); }));
      case 'closeSession':
        return jsonResponse_(withLock_(function () { return handleCloseSession_(user, body); }));
      case 'openNewSession':
        return jsonResponse_(withLock_(function () { return handleOpenNewSession_(user); }));
      case 'createExpense':
        return jsonResponse_(withLock_(function () { return handleCreateExpense_(user, body); }));
      case 'deleteExpense':
        return jsonResponse_(withLock_(function () { return handleDeleteExpense_(user, body); }));
      case 'createStockEntry':
        return jsonResponse_(withLock_(function () { return handleCreateStockEntry_(user, body); }));
      case 'deleteStockEntry':
        return jsonResponse_(withLock_(function () { return handleDeleteStockEntry_(user, body); }));
      case 'listUsers':
        return jsonResponse_(handleListUsers_(user));
      case 'createUser':
        return jsonResponse_(withLock_(function () { return handleCreateUser_(user, body); }));
      case 'toggleUserActive':
        return jsonResponse_(withLock_(function () { return handleToggleUserActive_(user, body); }));
      case 'resetUserPin':
        return jsonResponse_(withLock_(function () { return handleResetUserPin_(user, body); }));
      case 'storageStatus':
        return jsonResponse_(handleStorageStatus_(user));
      default:
        return jsonResponse_({ ok: false, error: 'Aksi tidak dikenal: ' + action });
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// 3. AUTENTIKASI & TOKEN
// ============================================================================

function hashPin_(pin) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(pin));
  return bytes
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

function makeToken_(user) {
  var secret = getOrCreateSecret_();
  var payload = Utilities.base64EncodeWebSafe(
    JSON.stringify({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 16, // 16 jam
    })
  );
  var sigBytes = Utilities.computeHmacSha256Signature(payload, secret);
  var sig = Utilities.base64EncodeWebSafe(sigBytes);
  return payload + '.' + sig;
}

function verifyToken_(token) {
  if (!token || typeof token !== 'string') return null;
  var parts = token.split('.');
  if (parts.length !== 2) return null;
  var secret = getOrCreateSecret_();
  var expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(parts[0], secret)
  );
  if (parts[1] !== expectedSig) return null;
  var decoded = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  if (!decoded || decoded.exp < Date.now()) return null;
  return decoded;
}

function getOrCreateSecret_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('AUTH_SECRET');
  if (!s) {
    s = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty('AUTH_SECRET', s);
  }
  return s;
}

function handleLogin_(body) {
  var username = String(body.username || '').trim().toLowerCase();
  var pin = String(body.pin || '').trim();
  if (!username || !pin) {
    return { ok: false, error: 'Username dan PIN wajib diisi.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.PENGGUNA);
  var rows = sheet.getDataRange().getValues();

  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];
    if (String(row[1]).trim().toLowerCase() === username) {
      var active = row[5] === true || String(row[5]).toUpperCase() === 'TRUE';
      if (!active) {
        return { ok: false, error: 'Akun nonaktif. Hubungi Admin.' };
      }
      var attempts = Number(row[6] || 0);
      if (attempts >= CONFIG.MAX_PIN_ATTEMPTS) {
        return { ok: false, error: 'Akun terkunci (5x salah PIN). Hubungi Admin.' };
      }
      if (String(row[3]) !== hashPin_(pin)) {
        var nextAttempts = attempts + 1;
        sheet.getRange(i + 1, 7).setValue(nextAttempts);
        var rem = CONFIG.MAX_PIN_ATTEMPTS - nextAttempts;
        return {
          ok: false,
          error: rem > 0 ? 'PIN salah. Sisa percobaan: ' + rem + ' kali.' : 'Akun terkunci karena 5x salah PIN.',
        };
      }

      sheet.getRange(i + 1, 7).setValue(0);
      var user = {
        id: String(row[0]),
        username: String(row[1]),
        name: String(row[2]),
        role: String(row[4]),
      };
      return {
        ok: true,
        user: user,
        token: makeToken_(user),
      };
    }
  }
  return { ok: false, error: 'Username tidak ditemukan.' };
}

// ============================================================================
// 4. BOOTSTRAP DATA (Sesi aktif, Transaksi, File, Riwayat, Versi Laporan)
// ============================================================================

function handleBootstrap_(user, body) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sesiRows = ss.getSheetByName(TABS.SESI).getDataRange().getValues();
  var activeSessionRow = sesiRows[sesiRows.length - 1];
  var activeSessionId = String(activeSessionRow[0]);
  var requestedSessionId = body && body.sessionId ? String(body.sessionId) : activeSessionId;

  var sessions = [];
  for (var s = sesiRows.length - 1; s >= 1; s--) {
    var sr = sesiRows[s];
    if (!sr[0]) continue;
    sessions.push({
      id: String(sr[0]),
      number: Number(sr[1] || s),
      openedAt: String(sr[2] || ''),
      closedAt: sr[3] ? String(sr[3]) : undefined,
      status: String(sr[4] || 'Aktif'),
      reportVersions: [],
    });
  }

  var versiRows = ss.getSheetByName(TABS.VERSI).getDataRange().getValues();
  var reportVersions = [];
  for (var v = 1; v < versiRows.length; v++) {
    if (String(versiRows[v][0]) === activeSessionId) {
      reportVersions.push({
        versionNumber: String(versiRows[v][1]),
        createdAt: String(versiRows[v][2]),
        createdBy: String(versiRows[v][3]),
        transactionIds: JSON.parse(versiRows[v][4] || '[]'),
        summary: JSON.parse(versiRows[v][5] || '{}'),
        shareUrl: String(versiRows[v][6]),
      });
    }
  }

  var fileRows = ss.getSheetByName(TABS.FILE).getDataRange().getValues();
  var filesByTrx = {};
  var gasUrl = ScriptApp.getService().getUrl();
  for (var f = 1; f < fileRows.length; f++) {
    var fr = fileRows[f];
    var trxId = String(fr[1]);
    if (!filesByTrx[trxId]) filesByTrx[trxId] = [];
    var fileId = String(fr[6]);
    var deleted = String(fr[4]) === 'Dihapus';
    filesByTrx[trxId].push({
      id: String(fr[0]),
      jenis: String(fr[2]),
      name: String(fr[3]),
      status: String(fr[4]),
      dataUrl: deleted ? '' : gasUrl + '?action=image&fileId=' + encodeURIComponent(fileId),
      fingerprint: String(fr[7]),
      createdAt: String(fr[8]),
    });
  }

  var histRows = ss.getSheetByName(TABS.RIWAYAT).getDataRange().getValues();
  var histByTrx = {};
  for (var h = 1; h < histRows.length; h++) {
    var hr = histRows[h];
    var targetId = String(hr[3]);
    if (!histByTrx[targetId]) histByTrx[targetId] = [];
    histByTrx[targetId].push({
      id: String(hr[0]),
      timestamp: String(hr[1]),
      userName: String(hr[2]),
      action: String(hr[4]),
      oldValue: hr[5] ? String(hr[5]) : undefined,
      newValue: hr[6] ? String(hr[6]) : undefined,
    });
  }

  var trxRows = ss.getSheetByName(TABS.TRANSAKSI).getDataRange().getValues();
  var transactions = [];
  for (var i = trxRows.length - 1; i >= 1; i--) {
    var r = trxRows[i];
    if (requestedSessionId !== 'ALL' && String(r[1]) !== requestedSessionId) continue;
    var id = String(r[0]);
    var trxFiles = filesByTrx[id] || [];
    var paymentProof = findFirstFile_(trxFiles, 'bukti pembayaran');
    var shippingProof = findFirstFile_(trxFiles, 'bukti ongkir');
    var settlementProof = findFirstFile_(trxFiles, 'bukti pelunasan');
    var shoePhotos = trxFiles.filter(function (x) {
      return x.jenis === 'foto sepatu';
    });
    var shipOcr = r[14] ? JSON.parse(String(r[14])) : undefined;
    var payType = r[29] ? String(r[29]) : 'lunas';

    transactions.push({
      id: id,
      sessionId: String(r[1]),
      createdAt: String(r[2]),
      updatedAt: String(r[3]),
      version: Number(r[4] || 1),
      operatorId: String(r[5]),
      operatorName: String(r[6]),
      buyerName: String(r[7]),
      pairCount: Number(r[8] || 1),
      shippingType: String(r[9]),
      shippingIncludedAmount: Number(r[10] || 0),
      shippingSeparateAmount: Number(r[11] || 0),
      discountAmount: Number(r[37] || 0),
      shippingStatus: String(r[12]),
      shippingFundsStatus: String(r[13]),
      shippingOcr: shipOcr,
      shippingProof: shippingProof || undefined,
      nominal: r[15] !== '' ? Number(r[15]) : null,
      ocr: {
        nominal: r[15] !== '' ? Number(r[15]) : null,
        transferDateTime: String(r[16] || ''),
        senderName: String(r[17] || ''),
        recipientName: String(r[18] || ''),
        sourceBank: String(r[19] || ''),
        destBank: String(r[20] || ''),
        referenceNumber: String(r[21] || ''),
        transferStatusText: String(r[22] || ''),
      },
      dataStatus: String(r[23]),
      fundsStatus: String(r[24]),
      flagReason: r[25] ? String(r[25]) : undefined,
      fulfillmentStage: String(r[26] || 'Hold'),
      trackingNumber: r[27] ? String(r[27]) : undefined,
      holdReason: r[36] ? String(r[36]) : undefined,
      note: r[38] ? String(r[38]) : undefined,
      paymentType: payType,
      agreedTotalAmount: r[30] !== '' && r[30] !== undefined ? Number(r[30]) : undefined,
      dpAmount: r[31] !== '' && r[31] !== undefined ? Number(r[31]) : undefined,
      settlementDueDate: r[32] ? String(r[32]) : undefined,
      settlementAmount: r[33] !== '' && r[33] !== undefined ? Number(r[33]) : undefined,
      settlementProof: settlementProof || undefined,
      settlementFundsStatus: r[34] ? String(r[34]) : undefined,
      settlementPaidAt: r[35] ? String(r[35]) : undefined,
      paymentProof: paymentProof || { id: '', name: 'Tidak tersedia', dataUrl: '', fingerprint: '', createdAt: '' },
      shoePhotos: shoePhotos,
      history: histByTrx[id] || [],
    });
  }

  var expenses = [];
  if (user.role === 'admin' || user.role === 'atasan') {
    var expSheet = ss.getSheetByName(TABS.PENGELUARAN);
    if (expSheet && expSheet.getLastRow() > 1) {
      var expRows = expSheet.getDataRange().getValues();
      for (var e = expRows.length - 1; e >= 1; e--) {
        var er = expRows[e];
        if (!er[0]) continue;
        if (requestedSessionId !== 'ALL' && String(er[1]) !== requestedSessionId) continue;
        var expFileId = er[9] ? String(er[9]) : '';
        expenses.push({
          id: String(er[0]),
          sessionId: String(er[1]),
          createdAt: String(er[2]),
          createdById: String(er[3]),
          createdByName: String(er[4]),
          category: String(er[5]),
          description: String(er[6]),
          amount: Number(er[7] || 0),
          note: er[8] ? String(er[8]) : undefined,
          proof: expFileId
            ? {
                id: expFileId,
                name: String(er[10] || 'Nota Pengeluaran'),
                dataUrl: gasUrl + '?action=image&fileId=' + encodeURIComponent(expFileId),
                fingerprint: '',
                createdAt: String(er[2]),
              }
            : undefined,
        });
      }
    }
  }

  var stockData = computeStockData_(ss, user.role === 'admin' || user.role === 'atasan');

  return {
    ok: true,
    user: user,
    session: {
      id: activeSessionId,
      number: Number(activeSessionRow[1]),
      openedAt: String(activeSessionRow[2]),
      closedAt: activeSessionRow[3] ? String(activeSessionRow[3]) : undefined,
      status: String(activeSessionRow[4]),
      reportVersions: reportVersions,
    },
    sessions: sessions,
    transactions: transactions,
    expenses: expenses,
    stockSummary: stockData.summary,
    stockEntries: stockData.entries,
  };
}

function computeStockData_(ss, includeEntries) {
  var trxRows = ss.getSheetByName(TABS.TRANSAKSI).getDataRange().getValues();
  var totalSoldGlobal = 0;
  for (var i = 1; i < trxRows.length; i++) {
    if (!trxRows[i][0]) continue;
    if (String(trxRows[i][23]) === 'Dibatalkan') continue;
    totalSoldGlobal += Number(trxRows[i][8] || 1);
  }

  var totalIn = 0;
  var entries = [];
  var stockSheet = ss.getSheetByName(TABS.STOK);
  if (stockSheet && stockSheet.getLastRow() > 1) {
    var sRows = stockSheet.getDataRange().getValues();
    for (var j = sRows.length - 1; j >= 1; j--) {
      var sr = sRows[j];
      if (!sr[0]) continue;
      var qty = Number(sr[5] || 0);
      totalIn += qty;
      if (includeEntries) {
        entries.push({
          id: String(sr[0]),
          createdAt: String(sr[1]),
          createdById: String(sr[2]),
          createdByName: String(sr[3]),
          type: String(sr[4] || 'masuk'),
          quantity: qty,
          note: sr[6] ? String(sr[6]) : undefined,
        });
      }
    }
  }

  return {
    summary: {
      totalIn: totalIn,
      totalSoldGlobal: totalSoldGlobal,
      remainingStock: totalIn - totalSoldGlobal,
    },
    entries: entries,
  };
}

function handleCreateStockEntry_(user, body) {
  if (user.role !== 'admin' && user.role !== 'atasan') {
    return { ok: false, error: 'Akses ditolak. Hanya Admin & Atasan yang dapat mengelola stok.' };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var stockSheet = ensureStockSheet_(ss);
  var nowIso = nowWibIso_();
  var seq = stockSheet.getLastRow() + 100;
  var stockId = 'STK-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd') + '-' + seq;
  var type = body.type === 'koreksi' ? 'koreksi' : 'masuk';
  var qty = Number(body.quantity || 0);
  if (type === 'masuk') {
    qty = Math.abs(qty);
  }
  if (!qty || isNaN(qty)) {
    return { ok: false, error: 'Jumlah stok tidak valid.' };
  }
  var note = String(body.note || '').trim();

  stockSheet.appendRow([
    stockId,
    nowIso,
    user.id,
    user.name,
    type,
    qty,
    note,
  ]);

  appendHistory_(ss, user.name, stockId, 'Stok ' + type + ' (' + (qty > 0 ? '+' + qty : qty) + ' psg)', '', note);
  var stockData = computeStockData_(ss, true);
  return {
    ok: true,
    entry: {
      id: stockId,
      createdAt: nowIso,
      createdById: user.id,
      createdByName: user.name,
      type: type,
      quantity: qty,
      note: note || undefined,
    },
    stockSummary: stockData.summary,
  };
}

function handleDeleteStockEntry_(user, body) {
  if (user.role !== 'admin' && user.role !== 'atasan') {
    return { ok: false, error: 'Akses ditolak.' };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var stockSheet = ss.getSheetByName(TABS.STOK);
  if (!stockSheet || stockSheet.getLastRow() <= 1) {
    return { ok: false, error: 'Data stok tidak ditemukan.' };
  }
  var rows = stockSheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(body.id)) {
      stockSheet.deleteRow(i + 1);
      appendHistory_(ss, user.name, String(body.id), 'Hapus catatan stok', String(rows[i][5]) + ' psg', 'Dihapus');
      var stockData = computeStockData_(ss, true);
      return { ok: true, stockSummary: stockData.summary };
    }
  }
  return { ok: false, error: 'Data stok tidak ditemukan.' };
}

function handleCreateExpense_(user, body) {
  if (user.role !== 'admin' && user.role !== 'atasan') {
    return { ok: false, error: 'Akses ditolak. Hanya Admin & Atasan yang dapat mencatat pengeluaran.' };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var expSheet = ensureExpenseSheet_(ss);
  var nowIso = nowWibIso_();
  var seq = expSheet.getLastRow() + 100;
  var expId = 'EXP-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd') + '-' + seq;

  var driveFileId = '';
  var fileName = '';
  if (body.proof && body.proof.dataUrl) {
    var folder = getOrCreateDriveFolder_();
    var fileInfo = saveImageToDrive_(folder, ss, expId, 'bukti pengeluaran', body.proof);
    driveFileId = fileInfo.driveFileId;
    fileName = String(body.proof.name || 'Nota Pengeluaran');
  }

  var amount = Math.max(0, Number(body.amount || 0));
  expSheet.appendRow([
    expId,
    String(body.sessionId || 'sesi-1'),
    nowIso,
    user.id,
    user.name,
    String(body.category || 'Operasional').trim(),
    String(body.description || '').trim(),
    amount,
    String(body.note || '').trim(),
    driveFileId,
    fileName,
  ]);

  appendHistory_(ss, user.name, expId, 'Catat pengeluaran (' + String(body.category || '') + ')', '', 'Rp' + amount);
  return { ok: true, id: expId, createdAt: nowIso, driveFileId: driveFileId };
}

function handleDeleteExpense_(user, body) {
  if (user.role !== 'admin' && user.role !== 'atasan') {
    return { ok: false, error: 'Akses ditolak.' };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var expSheet = ss.getSheetByName(TABS.PENGELUARAN);
  if (!expSheet || expSheet.getLastRow() <= 1) {
    return { ok: false, error: 'Data pengeluaran tidak ditemukan.' };
  }
  var rows = expSheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(body.id)) {
      expSheet.deleteRow(i + 1);
      appendHistory_(ss, user.name, String(body.id), 'Hapus catatan pengeluaran', String(rows[i][6]), 'Dihapus');
      return { ok: true };
    }
  }
  return { ok: false, error: 'Data pengeluaran tidak ditemukan.' };
}

function findFirstFile_(list, jenis) {
  for (var i = 0; i < list.length; i++) {
    if (list[i].jenis === jenis) return list[i];
  }
  return null;
}

// ============================================================================
// 5. TRANSAKSI & UPLOAD DRIVE
// ============================================================================

function handleCreateTransaction_(user, body) {
  if (user.role === 'atasan') {
    return { ok: false, error: 'Atasan hanya memiliki akses lihat.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var trxSheet = ss.getSheetByName(TABS.TRANSAKSI);
  var clientReqId = String(body.clientRequestId || '');

  // Idempotensi: jika koneksi gagal & dikirim ulang, jangan buat baris ganda
  if (clientReqId) {
    var existing = trxSheet.getDataRange().getValues();
    for (var i = 1; i < existing.length; i++) {
      if (String(existing[i][28]) === clientReqId) {
        return { ok: true, id: String(existing[i][0]), deduplicated: true };
      }
    }
  }

  var nowIso = nowWibIso_();
  var seq = trxSheet.getLastRow() + 100;
  var trxId = 'TRX-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd') + '-' + seq;
  var folder = getOrCreateDriveFolder_();

  // Simpan gambar ke Drive privat (cache subfolder & batch tulis tab File)
  var subfolderCache = {};
  var pendingFileRows = [];
  var paymentFile = saveImageToDrive_(folder, ss, trxId, 'bukti pembayaran', body.paymentProof, subfolderCache, pendingFileRows);
  var shoeFiles = (body.shoePhotos || []).map(function (p) {
    return saveImageToDrive_(folder, ss, trxId, 'foto sepatu', p, subfolderCache, pendingFileRows);
  });
  var shippingFile = body.shippingProof
    ? saveImageToDrive_(folder, ss, trxId, 'bukti ongkir', body.shippingProof, subfolderCache, pendingFileRows)
    : null;

  if (pendingFileRows.length > 0) {
    var fileSheet = ss.getSheetByName(TABS.FILE);
    fileSheet.getRange(fileSheet.getLastRow() + 1, 1, pendingFileRows.length, 9).setValues(pendingFileRows);
  }

  var shippingStatus =
    body.shippingType === 'terpisah'
      ? shippingFile
        ? 'Lengkap'
        : 'Ongkir menyusul'
      : body.shippingType === 'termasuk'
      ? 'Lengkap'
      : 'Tidak ada';

  var shippingFundsStatus = body.shippingType === 'terpisah' ? 'Belum dicek' : 'Dana sudah masuk';

  var payType = body.paymentType === 'dp' ? 'dp' : 'lunas';
  var agreedTotal = payType === 'dp' ? Number(body.agreedTotalAmount || 0) : 0;
  var dpAmt = payType === 'dp' ? Number(body.dpAmount || 0) : 0;
  var dueDate = payType === 'dp' ? String(body.settlementDueDate || '') : '';

  trxSheet.appendRow([
    trxId,
    body.sessionId || 'sesi-1',
    nowIso,
    nowIso,
    1,
    user.id,
    user.name,
    String(body.buyerName || '').trim(),
    Number(body.pairCount || 1),
    String(body.shippingType),
    Number(body.shippingIncludedAmount || 0),
    Number(body.shippingSeparateAmount || 0),
    shippingStatus,
    shippingFundsStatus,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'Diproses',
    'Belum dicek',
    '',
    'Hold',
    '',
    clientReqId,
    payType,
    agreedTotal || '',
    dpAmt || '',
    dueDate,
    '',
    payType === 'dp' ? 'Belum dicek' : '',
    '',
    '',
    Math.max(0, Number(body.discountAmount || 0)),
    String(body.note || '').trim(),
  ]);

  appendHistory_(ss, user.name, trxId, 'Transaksi disimpan & masuk antrean OCR', '', 'Diproses');

  return {
    ok: true,
    id: trxId,
    paymentFile: paymentFile,
    shoeFiles: shoeFiles,
    shippingFile: shippingFile,
  };
}

function saveImageToDrive_(folder, ss, trxId, jenis, fileObj, subfolderCache, pendingFileRows) {
  var dataUrl = String(fileObj.dataUrl || '');
  var parts = dataUrl.split(',');
  var mime = 'image/jpeg';
  var base64 = parts.length > 1 ? parts[1] : parts[0];
  if (parts.length > 1) {
    var m = parts[0].match(/data:([^;]+);base64/);
    if (m) mime = m[1];
  }

  var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, fileObj.name || trxId + '.jpg');
  var subName = DRIVE_SUBFOLDER_MAP[jenis];
  var targetFolder = subName ? getOrCreateSubfolder_(folder, subName, subfolderCache) : folder;
  var driveFile = targetFolder.createFile(blob);
  var fileRowId = 'file-' + Utilities.getUuid().slice(0, 8);
  var nowIso = nowWibIso_();

  var row = [
    fileRowId,
    trxId,
    jenis,
    fileObj.name || driveFile.getName(),
    'Aktif',
    driveFile.getUrl(),
    driveFile.getId(),
    String(fileObj.fingerprint || ''),
    nowIso,
  ];

  if (pendingFileRows) {
    pendingFileRows.push(row);
  } else {
    ss.getSheetByName(TABS.FILE).appendRow(row);
  }

  return {
    id: fileRowId,
    driveFileId: driveFile.getId(),
    url: driveFile.getUrl(),
  };
}

function servePrivateImage_(fileId, token) {
  if (!verifyToken_(token)) {
    return ContentService.createTextOutput('Unauthorized').setMimeType(ContentService.MimeType.TEXT);
  }
  var file = DriveApp.getFileById(fileId);
  var blob = file.getBlob();
  var b64 = Utilities.base64Encode(blob.getBytes());
  return jsonResponse_({
    ok: true,
    mimeType: blob.getContentType(),
    base64: b64,
  });
}

function handleUpdateOcrAndStatus_(user, body) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.TRANSAKSI);
  var idx = findTrxRowIndex_(sheet, body.id);
  if (idx === -1) return { ok: false, error: 'Transaksi tidak ditemukan.' };

  var nowIso = nowWibIso_();
  var ocr = body.ocr || {};
  var nextStatus = String(body.dataStatus || 'Perlu dicek');
  var curVersion = Number(sheet.getRange(idx, 5).getValue() || 1);

  sheet.getRange(idx, 4).setValue(nowIso);
  sheet.getRange(idx, 5).setValue(curVersion + 1);
  sheet.getRange(idx, 16).setValue(ocr.nominal !== null && ocr.nominal !== undefined ? Number(ocr.nominal) : '');
  sheet.getRange(idx, 17).setValue(ocr.transferDateTime || '');
  sheet.getRange(idx, 18).setValue(ocr.senderName || '');
  sheet.getRange(idx, 19).setValue(ocr.recipientName || '');
  sheet.getRange(idx, 20).setValue(ocr.sourceBank || '');
  sheet.getRange(idx, 21).setValue(ocr.destBank || '');
  sheet.getRange(idx, 22).setValue(ocr.referenceNumber || '');
  sheet.getRange(idx, 23).setValue(ocr.transferStatusText || '');
  sheet.getRange(idx, 24).setValue(nextStatus);
  sheet.getRange(idx, 26).setValue(body.flagReason || '');
  var isUnpaidDp = String(sheet.getRange(idx, 30).getValue()) === 'dp' && !String(sheet.getRange(idx, 36).getValue());
  sheet.getRange(idx, 27).setValue(nextStatus === 'Siap' && !isUnpaidDp ? 'Kemas' : 'Hold');

  appendHistory_(ss, 'Sistem OCR (' + user.name + ')', body.id, 'OCR selesai → ' + nextStatus, 'Diproses', nextStatus);
  return { ok: true, version: curVersion + 1 };
}

function handleApproveChecked_(user, body) {
  if (user.role === 'atasan') return { ok: false, error: 'Akses ditolak.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.TRANSAKSI);
  var idx = findTrxRowIndex_(sheet, body.id);
  if (idx === -1) return { ok: false, error: 'Transaksi tidak ditemukan.' };

  var curVersion = Number(sheet.getRange(idx, 5).getValue() || 1);
  if (curVersion !== Number(body.expectedVersion)) {
    return { ok: false, error: 'Data telah diubah oleh pengguna lain. Muat ulang sebelum menyimpan.' };
  }

  var nowIso = nowWibIso_();
  var oldNominal = sheet.getRange(idx, 16).getValue();

  sheet.getRange(idx, 4).setValue(nowIso);
  sheet.getRange(idx, 5).setValue(curVersion + 1);
  sheet.getRange(idx, 16).setValue(Number(body.nominal));
  sheet.getRange(idx, 17).setValue(body.transferDateTime || '');
  sheet.getRange(idx, 19).setValue(body.recipientName || 'JUARA THRIFT');
  sheet.getRange(idx, 20).setValue(body.sourceBank || '');
  sheet.getRange(idx, 22).setValue(body.referenceNumber || '');
  sheet.getRange(idx, 23).setValue('Berhasil');
  sheet.getRange(idx, 24).setValue('Siap');
  sheet.getRange(idx, 26).setValue('');
  var isUnpaidDpApprove = String(sheet.getRange(idx, 30).getValue()) === 'dp' && !String(sheet.getRange(idx, 36).getValue());
  sheet.getRange(idx, 27).setValue(isUnpaidDpApprove ? 'Hold' : 'Kemas');

  appendHistory_(
    ss,
    user.name,
    body.id,
    'Periksa & setujui data → Siap',
    oldNominal ? 'Rp' + oldNominal : 'Kosong',
    'Rp' + body.nominal
  );
  return { ok: true, version: curVersion + 1 };
}

function handleUpdateDetails_(user, body) {
  if (user.role === 'atasan') return { ok: false, error: 'Akses ditolak.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.TRANSAKSI);
  var idx = findTrxRowIndex_(sheet, body.id);
  if (idx === -1) return { ok: false, error: 'Transaksi tidak ditemukan.' };

  var curVersion = Number(sheet.getRange(idx, 5).getValue() || 1);
  if (curVersion !== Number(body.expectedVersion)) {
    return { ok: false, error: 'Konflik data: transaksi diubah orang lain. Muat ulang dulu.' };
  }

  var oldBuyer = sheet.getRange(idx, 8).getValue();
  sheet.getRange(idx, 4).setValue(nowWibIso_());
  sheet.getRange(idx, 5).setValue(curVersion + 1);
  sheet.getRange(idx, 8).setValue(String(body.buyerName || oldBuyer));
  sheet.getRange(idx, 9).setValue(Math.max(1, Number(body.pairCount || 1)));
  sheet.getRange(idx, 11).setValue(Math.max(0, Number(body.shippingIncludedAmount || 0)));
  sheet.getRange(idx, 12).setValue(Math.max(0, Number(body.shippingSeparateAmount || 0)));
  if (body.discountAmount !== undefined) {
    sheet.getRange(idx, 38).setValue(Math.max(0, Number(body.discountAmount || 0)));
  }

  appendHistory_(ss, user.name, body.id, 'Ubah rincian transaksi', String(oldBuyer), String(body.buyerName));
  return { ok: true, version: curVersion + 1 };
}

function handleCancelTransaction_(user, body) {
  if (user.role === 'atasan') return { ok: false, error: 'Akses ditolak.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.TRANSAKSI);
  var idx = findTrxRowIndex_(sheet, body.id);
  if (idx === -1) return { ok: false, error: 'Transaksi tidak ditemukan.' };

  var curVersion = Number(sheet.getRange(idx, 5).getValue() || 1);
  if (curVersion !== Number(body.expectedVersion)) {
    return { ok: false, error: 'Data berubah. Muat ulang sebelum membatalkan.' };
  }

  var oldStatus = sheet.getRange(idx, 24).getValue();
  sheet.getRange(idx, 4).setValue(nowWibIso_());
  sheet.getRange(idx, 5).setValue(curVersion + 1);
  sheet.getRange(idx, 24).setValue('Dibatalkan');
  sheet.getRange(idx, 27).setValue('Selesai');

  appendHistory_(ss, user.name, body.id, 'Batalkan transaksi', String(oldStatus), 'Dibatalkan');
  return { ok: true, version: curVersion + 1 };
}

function handleMarkFunds_(user, body) {
  if (user.role !== 'admin') {
    return { ok: false, error: 'Hanya Admin yang dapat menandai dana masuk.' };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.TRANSAKSI);
  var idx = findTrxRowIndex_(sheet, body.id);
  if (idx === -1) return { ok: false, error: 'Transaksi tidak ditemukan.' };

  var curVersion = Number(sheet.getRange(idx, 5).getValue() || 1);
  var col = body.target === 'shipping' ? 14 : body.target === 'settlement' ? 35 : 25;
  sheet.getRange(idx, 4).setValue(nowWibIso_());
  sheet.getRange(idx, 5).setValue(curVersion + 1);
  sheet.getRange(idx, col).setValue('Dana sudah masuk');

  appendHistory_(ss, user.name, body.id, 'Tandai Dana sudah masuk (' + (body.target || 'main') + ')', 'Belum dicek', 'Dana sudah masuk');
  return { ok: true, version: curVersion + 1 };
}

function handleAttachSettlement_(user, body) {
  if (user.role === 'atasan') return { ok: false, error: 'Akses ditolak.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.TRANSAKSI);
  var idx = findTrxRowIndex_(sheet, body.id);
  if (idx === -1) return { ok: false, error: 'Transaksi tidak ditemukan.' };

  var folder = getOrCreateDriveFolder_();
  var fileInfo = saveImageToDrive_(folder, ss, body.id, 'bukti pelunasan', body.proof);
  var curVersion = Number(sheet.getRange(idx, 5).getValue() || 1);
  var nowIso = nowWibIso_();
  var dataStatus = String(sheet.getRange(idx, 24).getValue());

  sheet.getRange(idx, 4).setValue(nowIso);
  sheet.getRange(idx, 5).setValue(curVersion + 1);
  sheet.getRange(idx, 34).setValue(Number(body.amount || 0));
  sheet.getRange(idx, 35).setValue('Belum dicek');
  sheet.getRange(idx, 36).setValue(nowIso);
  if (dataStatus === 'Siap') {
    sheet.getRange(idx, 27).setValue('Kemas');
  }

  appendHistory_(ss, user.name, body.id, 'Upload bukti pelunasan DP', 'Belum lunas', 'Lunas (Rp' + body.amount + ')');
  return { ok: true, fileInfo: fileInfo, version: curVersion + 1, settlementPaidAt: nowIso };
}

function handleAttachShipping_(user, body) {
  if (user.role === 'atasan') return { ok: false, error: 'Akses ditolak.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.TRANSAKSI);
  var idx = findTrxRowIndex_(sheet, body.id);
  if (idx === -1) return { ok: false, error: 'Transaksi tidak ditemukan.' };

  var folder = getOrCreateDriveFolder_();
  var fileInfo = saveImageToDrive_(folder, ss, body.id, 'bukti ongkir', body.proof);
  var curVersion = Number(sheet.getRange(idx, 5).getValue() || 1);

  sheet.getRange(idx, 4).setValue(nowWibIso_());
  sheet.getRange(idx, 5).setValue(curVersion + 1);
  sheet.getRange(idx, 12).setValue(Number(body.amount || 0));
  sheet.getRange(idx, 13).setValue('Lengkap');
  sheet.getRange(idx, 27).setValue('Kemas');

  appendHistory_(ss, user.name, body.id, 'Lengkapi bukti ongkir terpisah', 'Ongkir menyusul', 'Lengkap (Rp' + body.amount + ')');
  return { ok: true, fileInfo: fileInfo, version: curVersion + 1 };
}

function handleUpdateFulfillment_(user, body) {
  if (user.role === 'atasan') return { ok: false, error: 'Akses ditolak.' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.TRANSAKSI);
  var idx = findTrxRowIndex_(sheet, body.id);
  if (idx === -1) return { ok: false, error: 'Transaksi tidak ditemukan.' };

  var curVersion = Number(sheet.getRange(idx, 5).getValue() || 1);
  var oldStage = sheet.getRange(idx, 27).getValue();
  var nextStage = String(body.stage);
  var holdReason = nextStage === 'Hold' ? String(body.holdReason || '').trim() : '';

  sheet.getRange(idx, 4).setValue(nowWibIso_());
  sheet.getRange(idx, 5).setValue(curVersion + 1);
  sheet.getRange(idx, 27).setValue(nextStage);
  if (body.trackingNumber !== undefined) {
    sheet.getRange(idx, 28).setValue(String(body.trackingNumber));
  }
  sheet.getRange(idx, 37).setValue(holdReason);

  var histAction = holdReason
    ? 'Ubah tahap pengiriman (' + holdReason + ')'
    : 'Ubah tahap pengiriman';
  appendHistory_(ss, user.name, body.id, histAction, String(oldStage), nextStage);
  return { ok: true, version: curVersion + 1 };
}

function handleCloseSession_(user, body) {
  if (user.role !== 'admin') {
    return { ok: false, error: 'Hanya Admin yang berhak menutup penjualan.' };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sesiSheet = ss.getSheetByName(TABS.SESI);
  var lastRow = sesiSheet.getLastRow();
  var sessionId = String(sesiSheet.getRange(lastRow, 1).getValue());
  var nowIso = nowWibIso_();

  sesiSheet.getRange(lastRow, 4).setValue(nowIso);
  sesiSheet.getRange(lastRow, 5).setValue('Ditutup');

  var versiSheet = ss.getSheetByName(TABS.VERSI);
  versiSheet.appendRow([
    sessionId,
    String(body.versionNumber || 'v1.0'),
    nowIso,
    user.name,
    JSON.stringify(body.transactionIds || []),
    JSON.stringify(body.summary || {}),
    String(body.shareUrl || ''),
  ]);

  appendHistory_(ss, user.name, sessionId, 'Tutup sesi & simpan laporan ' + body.versionNumber, 'Aktif', 'Ditutup');
  return { ok: true };
}

function handleOpenNewSession_(user) {
  if (user.role !== 'admin') {
    return { ok: false, error: 'Hanya Admin yang berhak membuka sesi baru.' };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sesiSheet = ss.getSheetByName(TABS.SESI);
  var lastRow = sesiSheet.getLastRow();
  var currentStatus = String(sesiSheet.getRange(lastRow, 5).getValue());
  if (currentStatus !== 'Ditutup') {
    return { ok: false, error: 'Sesi saat ini masih aktif. Tutup sesi terlebih dahulu.' };
  }

  var currentNum = Number(sesiSheet.getRange(lastRow, 2).getValue() || 0);
  var nextNumber = currentNum + 1;
  var newSessionId = 'sesi-' + nextNumber;
  var nowIso = nowWibIso_();

  sesiSheet.appendRow([newSessionId, nextNumber, nowIso, '', 'Aktif']);
  appendHistory_(ss, user.name, newSessionId, 'Buka sesi penjualan baru #' + nextNumber, '', 'Aktif');

  return {
    ok: true,
    session: {
      id: newSessionId,
      number: nextNumber,
      openedAt: nowIso,
      status: 'Aktif',
      reportVersions: [],
    },
  };
}

function handleStorageStatus_(user) {
  if (user.role !== 'admin') {
    return { ok: false, error: 'Hanya Admin yang dapat melihat status penyimpanan.' };
  }
  var usedBytes = DriveApp.getStorageUsed();
  var limitBytes = DriveApp.getStorageLimit();
  var percentUsed = limitBytes > 0 ? Math.round((usedBytes / limitBytes) * 100) : 0;
  return {
    ok: true,
    usedBytes: usedBytes,
    limitBytes: limitBytes,
    percentUsed: percentUsed,
    warning80: percentUsed >= 80,
  };
}

function handleListUsers_(user) {
  if (user.role !== 'admin') {
    return { ok: false, error: 'Hanya Admin yang dapat melihat daftar pengguna.' };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var rows = ss.getSheetByName(TABS.PENGGUNA).getDataRange().getValues();
  var users = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r[0]) continue;
    users.push({
      id: String(r[0]),
      username: String(r[1]),
      name: String(r[2]),
      pin: '',
      role: String(r[4]),
      active: Boolean(r[5]),
      failedAttempts: Number(r[6] || 0),
    });
  }
  return { ok: true, users: users };
}

function handleCreateUser_(user, body) {
  if (user.role !== 'admin') {
    return { ok: false, error: 'Hanya Admin yang dapat menambah pengguna.' };
  }
  var nameLower = String(user.name || '').trim().toLowerCase();
  var unameLower = String(user.username || '').trim().toLowerCase();
  if (nameLower !== 'dian' && unameLower !== 'dian' && unameLower !== 'dian.admin' && user.id !== 'usr-dian') {
    return { ok: false, error: 'Hanya Admin Utama (Dian) yang dapat menambah pengguna baru.' };
  }
  var username = String(body.username || '').trim().toLowerCase();
  var name = String(body.name || '').trim();
  var pin = String(body.pin || '').trim();
  var role = String(body.role || '').trim();

  if (!username || !name) {
    return { ok: false, error: 'Username dan nama tampilan wajib diisi.' };
  }
  if (!/^\d{6}$/.test(pin)) {
    return { ok: false, error: 'PIN harus tepat 6 digit angka.' };
  }
  if (['penginput', 'admin', 'atasan'].indexOf(role) === -1) {
    return { ok: false, error: 'Role tidak valid.' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.PENGGUNA);
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][1]).trim().toLowerCase() === username) {
      return { ok: false, error: 'Username "' + username + '" sudah terdaftar.' };
    }
  }

  var newId = 'usr-' + Utilities.getUuid().slice(0, 8);
  sheet.appendRow([newId, username, name, hashPin_(pin), role, true, 0]);
  appendHistory_(ss, user.name, newId, 'Tambah pengguna ' + username, '', role);

  return {
    ok: true,
    user: {
      id: newId,
      username: username,
      name: name,
      pin: '',
      role: role,
      active: true,
      failedAttempts: 0,
    },
  };
}

function handleToggleUserActive_(user, body) {
  if (user.role !== 'admin') {
    return { ok: false, error: 'Hanya Admin yang dapat mengubah status pengguna.' };
  }
  var targetId = String(body.id || '');
  if (targetId === user.id) {
    return { ok: false, error: 'Tidak bisa menonaktifkan akun Anda sendiri.' };
  }
  var active = Boolean(body.active);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.PENGGUNA);
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === targetId) {
      var prev = Boolean(rows[i][5]);
      sheet.getRange(i + 1, 6).setValue(active);
      if (active) {
        sheet.getRange(i + 1, 7).setValue(0);
      }
      appendHistory_(
        ss,
        user.name,
        targetId,
        'Ubah status pengguna ' + String(rows[i][1]),
        prev ? 'Aktif' : 'Nonaktif',
        active ? 'Aktif' : 'Nonaktif'
      );
      return { ok: true };
    }
  }
  return { ok: false, error: 'Pengguna tidak ditemukan.' };
}

function handleResetUserPin_(user, body) {
  if (user.role !== 'admin') {
    return { ok: false, error: 'Hanya Admin yang dapat mereset PIN.' };
  }
  var targetId = String(body.id || '');
  var newPin = String(body.newPin || '').trim();
  if (!/^\d{6}$/.test(newPin)) {
    return { ok: false, error: 'PIN baru harus tepat 6 digit angka.' };
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.PENGGUNA);
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === targetId) {
      sheet.getRange(i + 1, 4).setValue(hashPin_(newPin));
      sheet.getRange(i + 1, 7).setValue(0);
      appendHistory_(ss, user.name, targetId, 'Reset PIN pengguna ' + String(rows[i][1]), '', 'PIN diperbarui');
      return { ok: true };
    }
  }
  return { ok: false, error: 'Pengguna tidak ditemukan.' };
}

// ============================================================================
// 6. HELPERS
// ============================================================================

function findTrxRowIndex_(sheet, trxId) {
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(trxId)) {
      return i + 1;
    }
  }
  return -1;
}

function nowWibIso_() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', "yyyy-MM-dd'T'HH:mm:ss'+07:00'");
}

function appendHistory_(ss, userName, targetId, action, oldValue, newValue) {
  ss.getSheetByName(TABS.RIWAYAT).appendRow([
    'hist-' + Utilities.getUuid().slice(0, 8),
    nowWibIso_(),
    userName,
    targetId,
    action,
    oldValue || '',
    newValue || '',
  ]);
}

// ============================================================================
// 7. HELPER MANUAL — Jalankan dari Editor Apps Script
// ============================================================================

/**
 * Tambah pengguna baru ke tab Pengguna.
 * Cara pakai:
 *   1. Edit 4 variabel di bawah sesuai data pengguna baru.
 *   2. Di editor Apps Script, pilih fungsi "tambahPengguna" lalu klik Run.
 *   3. Buka tab Pengguna di Spreadsheet untuk memverifikasi.
 *
 * Role yang valid: 'penginput' | 'admin' | 'atasan'
 */
function tambahPengguna() {
  var username = 'nama.pengguna';  // ← GANTI: username untuk login
  var name     = 'Nama Lengkap';  // ← GANTI: nama tampil di aplikasi
  var pin      = '123456';        // ← GANTI: PIN 6 digit
  var role     = 'penginput';     // ← GANTI: penginput / admin / atasan

  // --- Jangan ubah bagian di bawah ini ---
  if (!username || !name || !pin || pin.length !== 6 || !/^\d{6}$/.test(pin)) {
    throw new Error('Validasi gagal: username, name harus diisi; PIN harus tepat 6 angka.');
  }
  if (!['penginput', 'admin', 'atasan'].includes(role)) {
    throw new Error('Role tidak valid. Gunakan: penginput / admin / atasan');
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.PENGGUNA);
  if (!sheet) throw new Error('Tab Pengguna tidak ditemukan. Jalankan setupSpreadsheet() dulu.');

  // Cek duplikat username
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][1]).trim().toLowerCase() === username.trim().toLowerCase()) {
      throw new Error('Username "' + username + '" sudah ada di baris ' + (i + 1) + '. Gunakan username lain.');
    }
  }

  var newId = 'usr-' + Utilities.getUuid().slice(0, 8);
  sheet.appendRow([newId, username.trim(), name.trim(), hashPin_(pin), role, true, 0]);

  Logger.log('✅ Pengguna berhasil ditambahkan:');
  Logger.log('   ID       : ' + newId);
  Logger.log('   Username : ' + username);
  Logger.log('   Nama     : ' + name);
  Logger.log('   Role     : ' + role);
  Logger.log('   PIN      : ' + pin + ' (tersimpan sebagai hash SHA-256)');
}

/**
 * Nonaktifkan pengguna (tidak menghapus data, hanya set active = FALSE).
 * Cara pakai: ganti nilai "targetUsername", lalu klik Run.
 */
function nonaktifkanPengguna() {
  var targetUsername = 'nama.pengguna'; // ← GANTI: username yang ingin dinonaktifkan

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.PENGGUNA);
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][1]).trim().toLowerCase() === targetUsername.trim().toLowerCase()) {
      sheet.getRange(i + 1, 6).setValue(false);
      Logger.log('✅ Pengguna "' + targetUsername + '" berhasil dinonaktifkan (baris ' + (i + 1) + ').');
      return;
    }
  }
  Logger.log('❌ Username "' + targetUsername + '" tidak ditemukan.');
}

/**
 * Reset PIN pengguna yang terkunci atau lupa PIN.
 * Cara pakai: ganti targetUsername dan newPin, lalu klik Run.
 */
function resetPinPengguna() {
  var targetUsername = 'nama.pengguna'; // ← GANTI: username target
  var newPin         = '123456';        // ← GANTI: PIN baru 6 digit

  if (!/^\d{6}$/.test(newPin)) throw new Error('PIN baru harus tepat 6 angka.');

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.PENGGUNA);
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][1]).trim().toLowerCase() === targetUsername.trim().toLowerCase()) {
      sheet.getRange(i + 1, 4).setValue(hashPin_(newPin)); // kolom D = pin_hash
      sheet.getRange(i + 1, 7).setValue(0);               // kolom G = reset failed_attempts
      Logger.log('✅ PIN "' + targetUsername + '" berhasil direset. Failed attempts juga direset ke 0.');
      return;
    }
  }
  Logger.log('❌ Username "' + targetUsername + '" tidak ditemukan.');
}

/**
 * Buat atau perbarui tab Dashboard di Google Spreadsheet.
 * Jalankan fungsi ini sekali dari editor Apps Script (atau otomatis via setupSpreadsheet).
 */
function setupDashboard() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(TABS.DASHBOARD);
  if (!sheet) {
    sheet = ss.insertSheet(TABS.DASHBOARD, 0);
  }
  sheet.clear();
  sheet.setHiddenGridlines(true);

  // Deteksi pemisah argumen rumus berdasarkan locale Spreadsheet (',' untuk en_*, ';' untuk id_ID dll)
  var locale = String(ss.getSpreadsheetLocale() || 'id_ID');
  var sep = locale.indexOf('en_') === 0 ? ',' : ';';

  // Atur lebar kolom agar rapi
  sheet.setColumnWidth(1, 260);
  sheet.setColumnWidth(2, 160);
  sheet.setColumnWidth(3, 140);
  sheet.setColumnWidth(4, 220);
  sheet.setColumnWidth(5, 220);

  // Banner Judul
  sheet.getRange('A1:E1').merge()
    .setValue('JUARA SEPATU — DASHBOARD LAPORAN')
    .setBackground('#131315')
    .setFontColor('#FFB59A')
    .setFontWeight('bold')
    .setFontSize(14)
    .setHorizontalAlignment('left')
    .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 40);

  // Selector Sesi
  sheet.getRange('A3').setValue('Sesi Ditampilkan').setFontWeight('bold').setFontColor('#333333');
  sheet.getRange('B3')
    .setFormula('=IFERROR(INDEX(Sesi!A2:A' + sep + ' COUNTA(Sesi!A2:A))' + sep + ' "sesi-1")')
    .setBackground('#FFF3ED')
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setBorder(true, true, true, true, false, false, '#FF6B35', SpreadsheetApp.BorderStyle.SOLID);

  var sesiSheet = ss.getSheetByName(TABS.SESI);
  if (sesiSheet) {
    var rule = SpreadsheetApp.newDataValidation()
      .requireValueInRange(sesiSheet.getRange('A2:A100'), true)
      .setAllowInvalid(true)
      .build();
    sheet.getRange('B3').setDataValidation(rule);
  }

  sheet.getRange('D3').setValue('Status Sesi').setFontWeight('bold').setFontColor('#333333');
  sheet.getRange('E3')
    .setFormula('=IFERROR(INDEX(Sesi!E2:E' + sep + ' MATCH(B3' + sep + ' Sesi!A2:A' + sep + ' 0))' + sep + ' "-")')
    .setBackground('#F4F4F6')
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setBorder(true, true, true, true, false, false, '#CCCCCC', SpreadsheetApp.BorderStyle.SOLID);

  // Header Section
  sheet.getRange('A5:B5').merge()
    .setValue('RINGKASAN KEUANGAN (STATUS SIAP)')
    .setBackground('#1F1F23')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');
  sheet.getRange('D5:E5').merge()
    .setValue('STATUS OPERASIONAL')
    .setBackground('#1F1F23')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');
  sheet.setRowHeight(5, 28);

  var keuanganRows = [
    [
      'Penjualan Sepatu',
      '=SUMIFS(Transaksi!P:P' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap") - SUMIFS(Transaksi!K:K' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap")',
      '"Rp"#,##0',
    ],
    [
      'Total Pasang Terjual',
      '=SUMIFS(Transaksi!I:I' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap")',
      '#,##0" psg"',
    ],
    [
      'Harga Rata-rata / Pasang',
      '=IFERROR(B6/B7' + sep + ' 0)',
      '"Rp"#,##0',
    ],
    [
      'Total Diterima (Bukti + Ongkir + Pelunasan)',
      '=SUMIFS(Transaksi!P:P' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap") + SUMIFS(Transaksi!L:L' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap") + SUMIFS(Transaksi!AH:AH' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap")',
      '"Rp"#,##0',
    ],
    [
      'Total Ongkir (Termasuk + Terpisah)',
      '=SUMIFS(Transaksi!K:K' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap") + SUMIFS(Transaksi!L:L' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap")',
      '"Rp"#,##0',
    ],
    [
      'Piutang DP (Belum Lunas)',
      '=MAX(0' + sep + ' SUMIFS(Transaksi!AE:AE' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "<>Dibatalkan"' + sep + ' Transaksi!AD:AD' + sep + ' "dp"' + sep + ' Transaksi!AJ:AJ' + sep + ' "") - SUMIFS(Transaksi!P:P' + sep + ' Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "<>Dibatalkan"' + sep + ' Transaksi!AD:AD' + sep + ' "dp"' + sep + ' Transaksi!AJ:AJ' + sep + ' ""))',
      '"Rp"#,##0',
    ],
  ];

  for (var i = 0; i < keuanganRows.length; i++) {
    var rowNum = 6 + i;
    sheet.getRange(rowNum, 1).setValue(keuanganRows[i][0]).setBackground('#FAFAFB');
    sheet.getRange(rowNum, 2)
      .setFormula(keuanganRows[i][1])
      .setNumberFormat(keuanganRows[i][2])
      .setFontWeight(i === 0 || i === 3 || i === 5 ? 'bold' : 'normal')
      .setHorizontalAlignment('right')
      .setBackground('#FAFAFB');
  }
  sheet.getRange('A6:B11').setBorder(true, true, true, true, true, true, '#E2E2E6', SpreadsheetApp.BorderStyle.SOLID);

  var opRows = [
    ['Transaksi Siap', '=COUNTIFS(Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap")'],
    ['Perlu Dicek', '=COUNTIFS(Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Perlu dicek")'],
    ['Sedang Diproses', '=COUNTIFS(Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Diproses")'],
    ['Dibatalkan', '=COUNTIFS(Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Dibatalkan")'],
    ['Dana Belum Dicek', '=COUNTIFS(Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap"' + sep + ' Transaksi!Y:Y' + sep + ' "Belum dicek")'],
    ['Pengiriman Belum Selesai', '=COUNTIFS(Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "Siap"' + sep + ' Transaksi!AA:AA' + sep + ' "<>Selesai")'],
    ['Pembeli DP (Belum Lunas)', '=COUNTIFS(Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "<>Dibatalkan"' + sep + ' Transaksi!AD:AD' + sep + ' "dp"' + sep + ' Transaksi!AJ:AJ' + sep + ' "")'],
    ['Sepatu di-Hold', '=COUNTIFS(Transaksi!B:B' + sep + ' $B$3' + sep + ' Transaksi!X:X' + sep + ' "<>Dibatalkan"' + sep + ' Transaksi!AA:AA' + sep + ' "Hold")'],
  ];

  for (var j = 0; j < opRows.length; j++) {
    var rNum = 6 + j;
    sheet.getRange(rNum, 4).setValue(opRows[j][0]).setBackground('#FAFAFB');
    sheet.getRange(rNum, 5)
      .setFormula(opRows[j][1])
      .setNumberFormat('#,##0')
      .setFontWeight('bold')
      .setHorizontalAlignment('right')
      .setBackground('#FAFAFB');
  }
  sheet.getRange('D6:E13').setBorder(true, true, true, true, true, true, '#E2E2E6', SpreadsheetApp.BorderStyle.SOLID);

  // Rekap per Penginput
  sheet.getRange('A15:D15').merge()
    .setValue('REKAP PER PENGINPUT (STATUS SIAP)')
    .setBackground('#1F1F23')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');
  sheet.setRowHeight(15, 28);

  sheet.getRange('A16:D16')
    .setValues([['Nama Penginput', 'Jumlah Transaksi', 'Total Pasang', 'Total Nominal']])
    .setBackground('#ECECEF')
    .setFontWeight('bold');
  sheet.getRange('B16:D16').setHorizontalAlignment('right');

  var ampersand = String.fromCharCode(38);
  var qFormula = '=IFERROR(QUERY(Transaksi!A2:AK' + sep + ' "SELECT G, COUNT(A), SUM(I), SUM(P) WHERE B = \'"' + ampersand + 'B3' + ampersand + '"\' AND X = \'Siap\' GROUP BY G LABEL G \'\', COUNT(A) \'\', SUM(I) \'\', SUM(P) \'\'"' + sep + ' 0)' + sep + ' "Belum ada transaksi Siap")';
  sheet.getRange('A17').setFormula(qFormula);
  sheet.getRange('B17:C24').setNumberFormat('#,##0');
  sheet.getRange('B17:C24').setHorizontalAlignment('right');
  sheet.getRange('D17:D24').setNumberFormat('"Rp"#,##0');
  sheet.getRange('D17:D24').setHorizontalAlignment('right');

  // Daftar Pembeli DP (Belum Lunas)
  sheet.getRange('A26:E26').merge()
    .setValue('PEMBELI BAYAR DP (BELUM LUNAS)')
    .setBackground('#7A4B00')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');
  sheet.setRowHeight(26, 28);

  sheet.getRange('A27:E27')
    .setValues([['Nama Pembeli', 'Pasang', 'Total Kesepakatan', 'DP Masuk', 'Jatuh Tempo']])
    .setBackground('#FFF3CD')
    .setFontWeight('bold');
  sheet.getRange('B27:D27').setHorizontalAlignment('right');

  var qDpFormula = '=IFERROR(QUERY(Transaksi!A2:AK' + sep + ' "SELECT H, I, AE, P, AG WHERE B = \'"' + ampersand + 'B3' + ampersand + '"\' AND X <> \'Dibatalkan\' AND AD = \'dp\' AND (AJ = \'\' OR AJ IS NULL) LABEL H \'\', I \'\', AE \'\', P \'\', AG \'\'"' + sep + ' 0)' + sep + ' "Tidak ada pembeli DP belum lunas")';
  sheet.getRange('A28').setFormula(qDpFormula);
  sheet.getRange('B28:B37').setNumberFormat('#,##0');
  sheet.getRange('B28:B37').setHorizontalAlignment('right');
  sheet.getRange('C28:D37').setNumberFormat('"Rp"#,##0');
  sheet.getRange('C28:D37').setHorizontalAlignment('right');

  // Daftar Sepatu di-Hold (Dengan Alasan)
  sheet.getRange('A39:E39').merge()
    .setValue('SEPATU DI-HOLD (DENGAN ALASAN)')
    .setBackground('#5C1D1D')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');
  sheet.setRowHeight(39, 28);

  sheet.getRange('A40:E40')
    .setValues([['Nama Pembeli', 'Pasang', 'Penginput', 'Status Data', 'Alasan Hold / Minus']])
    .setBackground('#FDE8E8')
    .setFontWeight('bold');
  sheet.getRange('B40').setHorizontalAlignment('right');

  var qHoldFormula = '=IFERROR(QUERY(Transaksi!A2:AK' + sep + ' "SELECT H, I, G, X, AK WHERE B = \'"' + ampersand + 'B3' + ampersand + '"\' AND X <> \'Dibatalkan\' AND AA = \'Hold\' LABEL H \'\', I \'\', G \'\', X \'\', AK \'\'"' + sep + ' 0)' + sep + ' "Tidak ada paket di-Hold")';
  sheet.getRange('A41').setFormula(qHoldFormula);
  sheet.getRange('B41:B55').setNumberFormat('#,##0');
  sheet.getRange('B41:B55').setHorizontalAlignment('right');
  sheet.getRange('E41:E55').setWrap(true);

  Logger.log('✅ Tab Dashboard siap (locale: ' + locale + ', separator: "' + sep + '").');
}

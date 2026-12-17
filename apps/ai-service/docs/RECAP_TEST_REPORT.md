
# Agentris — ChatBot Recap Testing Report

## 1. Overview

| Item | Description |
|---|---|
| Project | Agentris |
| Feature | ChatBot Recap |
| Branch | feature/jalil-ai-recap |
| Contributor | Mohammad Jibrael Jalil Akbar Al Muntaha |
| Testing period | December 2026 |
| Environment | Local development |
| Status | Local regression completed, pending final review |

Laporan ini mendokumentasikan pengujian implementasi
fitur rekap ChatBot, integrasi AI Service dan Backend,
serta dampaknya terhadap alur pencatatan transaksi.

## 2. Testing Objectives

- Memastikan hasil rekap sesuai dengan data aktual.
- Memastikan periode rekap diproses dengan benar.
- Memastikan nominal dihitung oleh Backend.
- Memastikan rekap tidak mengubah data transaksi.
- Memastikan parameter tidak valid ditangani dengan aman.
- Memastikan alur pencatatan transaksi tetap berjalan.
- Memastikan data dummy pengujian dibersihkan.
- Mendokumentasikan keterbatasan implementasi.

## 3. Testing Environment

| Component | Technology |
|---|---|
| AI Service | Python, FastAPI |
| Intent classification | Existing Machine Learning model |
| Parameter extraction | Deterministic parser and Gemini |
| Parameter validation | Pydantic |
| Backend | Node.js, Express |
| Backend validation | Joi |
| Database | PostgreSQL, Prisma |
| Frontend | React, Vite |
| API testing | PowerShell HTTP requests |
| Manual testing | ChatBot frontend |
| Version control | Git |

Pengujian dilakukan pada lingkungan development lokal,
bukan lingkungan production.

## 4. Feature Coverage

### 4.1 Supported Metrics

- ringkasan
- pemasukan
- pengeluaran
- untung_kotor
- top_menu
- sentimen

Metric untung_kotor merupakan nama internal untuk
sisa pemasukan, bukan laba kotor akuntansi.

### 4.2 Supported Periods

- Hari ini.
- Kemarin.
- Minggu ini atau 7 hari terakhir (hari referensi
  dan enam hari sebelumnya, bukan minggu kalender).
- Bulan ini.
- Bulan lalu.
- Tahun ini.
- Bulan dan tahun eksplisit.
- Rentang tanggal custom.

Periode mengikuti kontrak Dashboard dan zona waktu WIB.

### 4.3 Validation Coverage

- Metric tidak valid.
- Period tidak valid.
- Tanggal custom tidak lengkap.
- Tanggal kalender tidak valid.
- Rentang tanggal terbalik.
- Periode tanpa transaksi.
- Permintaan yang membutuhkan klarifikasi.
- Pertanyaan di luar konteks.

## 5. Selected Test Results

### 5.1 Backend and Integration Testing

| Test | Result |
|---|---|
| READ tool registration and execution | 11/11 PASS |
| Backend security and validation | 10/10 PASS |
| Backend period testing | 7/7 PASS |
| Backend custom date range | 9/9 PASS |
| ChatBot custom date range | 12/12 PASS |
| Period isolation | 9/9 PASS |

### 5.2 AI Service Testing

| Test | Result |
|---|---|
| Initial live Gemini parameter extraction | 13/13 PASS |
| Hybrid extraction unit testing | 35/35 PASS |
| Hybrid extraction final Chat API testing | 12/12 PASS |
| Intent classification regression | 12/12 PASS |
| Recap intent guard date range testing | 20/20 PASS |
| Deterministic date range parser | 30/30 PASS |
| Clarification unit testing | 12/12 PASS |
| Live recap API retesting | 12/12 PASS |

Pengujian mencakup kombinasi unit testing dengan mock,
pemanggilan Gemini aktual, serta integrasi HTTP lokal.

### 5.3 Frontend and End-to-End Testing

| Test | Result |
|---|---|
| Recap content verification | 35/35 PASS |
| Monthly data integrity retesting | 3/3 PASS |
| Annual data verification | 11/11 PASS |

Pemeriksaan mencakup respons rekap, nominal,
periode, dan integritas data.

Tidak seluruh pemeriksaan tersebut merupakan
pengujian interaksi visual frontend.

### 5.4 Transaction Regression Testing

| Test | Result |
|---|---|
| Income draft | PASS |
| Expense draft | PASS |
| Draft cancellation | PASS |
| Income persistence | PASS |
| Expense persistence | PASS |
| Sequential duplicate confirmation | PASS |
| Out-of-context handling | PASS |
| Ambiguous transaction assessment | Completed |
| Final data integrity | 14/14 PASS |
| Authorized regression cleanup | 3/3 PASS |
| Post-cleanup verification | 16/16 PASS |

Ambiguous transaction assessment menemukan dua
keterbatasan semantik yang dijelaskan pada Bagian 9.

## 6. Final Regression Sign-off

| ID | Verification | Result |
|---|---|---|
| FIN01 | Intent classification | PASS |
| FIN02 | Income draft | PASS |
| FIN03 | Expense draft | PASS |
| FIN04 | Cancellation | PASS |
| FIN05 | Income persistence | PASS |
| FIN06 | Expense persistence | PASS |
| FIN07 | Duplicate confirmation | PASS |
| FIN08 | Out-of-context handling | PASS |
| FIN09 | Ambiguous transaction assessment | PASS |
| FIN10 | Recap intent guard | PASS |
| FIN11 | Date range parser | PASS |
| FIN12 | Clarification testing | PASS |
| FIN13 | Live recap retesting | PASS |
| FIN14 | Final data integrity | PASS |
| FIN15 | Cleanup verification | PASS |
| FIN16 | Final ledger snapshot | PASS |
| FIN17 | Final Dashboard snapshot | PASS |
| FIN18 | FastAPI health | PASS |
| FIN19 | Python syntax | PASS |
| FIN20 | JavaScript syntax | PASS |
| FIN21 | Git branch | PASS |
| FIN22 | Git diff check | PASS |
| FIN23 | Journal integrity | PASS |
| FIN24 | Known limitations recorded | PASS |

Final regression sign-off: 24/24 PASS.

Akumulasi pemeriksaan selama regression testing:
395/395 pemeriksaan teknis dan verifikasi lulus.

Angka 395 mencakup pemeriksaan berulang, validasi
integritas, dan sign-off. Angka tersebut bukan jumlah
skenario pengujian independen.

Validasi respons manual:

| Status | Count |
|---|---|
| PASS | 19 |
| PARTIAL | 1 |
| FAIL | 1 |
| Total | 21 |

FIN09 dinyatakan PASS karena proses assessment dan
dokumentasi keterbatasan telah diselesaikan, bukan
karena seluruh respons transaksi ambigu telah benar.

FIN22 memeriksa diff file tracked. Pemeriksaan file
untracked dilanjutkan pada tahap final review.

## 7. Database Integrity and Cleanup

### 7.1 Regression Baseline

| Metric | Before regression |
|---|---:|
| Transaction rows | 8 |
| Total income | Rp180.000 |
| Total expense | Rp200.000 |
| Remaining income | -Rp20.000 |
| Sales invoices | 4 |
| Average order value | Rp45.000 |

### 7.2 Temporary Regression Transactions

| Type | Item | Total |
|---|---|---:|
| Income | Soto Ayam | Rp24.000 |
| Expense | Gas elpiji | Rp35.000 |
| Income | Es Teh | Rp5.000 |

Ketiga transaksi dibuat untuk menguji persistensi
setelah konfirmasi dan perlindungan terhadap
konfirmasi berulang.

### 7.3 Before Cleanup

| Metric | Value |
|---|---:|
| Transaction rows | 11 |
| Total income | Rp209.000 |
| Total expense | Rp235.000 |
| Remaining income | -Rp26.000 |
| Sales invoices | 6 |

### 7.4 After Cleanup

| Metric | Value |
|---|---:|
| Transaction rows | 8 |
| Total income | Rp180.000 |
| Total expense | Rp200.000 |
| Remaining income | -Rp20.000 |
| Sales invoices | 4 |
| Average order value | Rp45.000 |

Cleanup dilakukan melalui endpoint transaksi yang
sesuai setelah mendapatkan persetujuan penghapusan.

Penghapusan dibatasi pada tiga transaksi dummy
yang telah diverifikasi sebelumnya.

Hasil verifikasi:

- Ketiga transaksi dummy tidak lagi ditemukan.
- Delapan baris transaksi awal tetap sesuai baseline.
- Snapshot Catatan sesuai baseline.
- Snapshot Dashboard sesuai baseline.
- Journal pengujian tetap sesuai snapshot sebelumnya.

Snapshot tersebut merupakan verifikasi data melalui
API dan bukan backup atau pemeriksaan seluruh database.

Cleanup dilakukan secara berurutan dan bukan
operasi database atomik.

## 8. Issues Found and Resolved

### 8.1 Inconsistent Metric Extraction

Problem:

Gemini dapat memberikan metric yang berbeda untuk
permintaan gabungan pemasukan dan pengeluaran.

Resolution:

- Menambahkan deterministic parser.
- Memetakan permintaan gabungan ke metric ringkasan.
- Mempertahankan Gemini sebagai fallback.
- Menggunakan deterministic response formatter.

### 8.2 Explicit Analytics Routing

Problem:

Permintaan analytics tertentu dapat diarahkan ke
intent transaksi ketika confidence classifier rendah.

Resolution:

- Menambahkan recap intent guard.
- Membatasi override pada pola analytics eksplisit.
- Mempertahankan model dan confidence threshold.

### 8.3 Explicit Date Range Routing

Problem:

Permintaan rekap dengan rentang tanggal eksplisit
dapat menghasilkan klarifikasi intent yang terlalu umum.

Resolution:

- Menambahkan pola rentang tanggal pada recap guard.
- Menambahkan deterministic date range parser.
- Memvalidasi tanggal kalender.
- Menangani rentang tanggal terbalik.
- Mengembalikan alasan klarifikasi spesifik.

Hasil pengujian:

- Date range guard: 20/20 PASS.
- Date range parser: 30/30 PASS.
- Clarification testing: 12/12 PASS.
- Live recap retesting: 12/12 PASS.

## 9. Known Limitations

### 9.1 Ambiguous Transaction Routing

| ID | Input | Status |
|---|---|---|
| AMB03 | Catat pengeluaran | FAIL |
| AMB04 | Catat pemasukan | PARTIAL |

AMB03:

Classifier memberikan intent di_luar_konteks dengan
confidence rendah. Pengguna menerima penolakan
konteks, bukan klarifikasi pencatatan pengeluaran.

AMB04:

Classifier memberikan intent pemasukan dengan
confidence rendah. Pengguna menerima klarifikasi
intent umum, bukan klarifikasi detail pemasukan.

Kedua kasus tidak membuat confirmation draft
dan tidak mengubah data transaksi.

Berdasarkan perbandingan source code, perilaku
tersebut diduga berasal dari routing transaksi
yang sudah tersedia sebelum fitur rekap.

Runtime branch main belum diuji secara langsung
untuk membuktikan perilaku yang sama.

Assessment:

- Recap blocking: No.
- Main runtime verified: No.
- Resolution: Deferred to separate transaction
  routing improvement.

### 9.2 Language Coverage

Deterministic parser hanya menangani pola yang
dikenali. Variasi lainnya bergantung pada fallback
Gemini setelah melewati intent routing.

Cakupan parser dan recap guard tidak sepenuhnya
identik.

High-confidence misclassification masih mungkin
menyebabkan routing yang tidak sesuai.

### 9.3 Sentiment Coverage

Pengujian sentimen end-to-end dilakukan pada
kondisi data ulasan kosong.

Pengujian tambahan diperlukan untuk memastikan
seluruh variasi sentimen non-kosong pada alur
end-to-end.

### 9.4 Conversation and Draft Persistence

Riwayat percakapan belum disimpan secara persisten.

Pengguna perlu mengirim kembali pertanyaan lengkap
ketika mendapatkan klarifikasi.

Draft transaksi masih menggunakan penyimpanan
sementara dalam memori Backend.

### 9.5 Duplicate Confirmation Coverage

Pengujian membuktikan penolakan konfirmasi berulang
secara berurutan pada runtime lokal.

Pengujian concurrency dan restart recovery belum
menjadi bagian dari verifikasi tersebut.

### 9.6 Testing Scope

Pengujian dilakukan secara lokal dengan data
dan skenario yang terbatas.

Tidak ada klaim bahwa implementasi telah mencakup
seluruh variasi input, beban production, atau
seluruh kondisi kegagalan layanan.

Sebagian script pengujian dijalankan secara
sementara dan belum disimpan sebagai automated
test suite di repository.

## 10. Conclusion

Fitur rekap ChatBot telah diimplementasikan dan
melewati pengujian lokal sesuai cakupan yang diuji.

Hasil pengujian menunjukkan bahwa:

- Rekap menggunakan data aktual dari Backend.
- Nominal tidak dihitung oleh Gemini.
- Rekap tidak membuat draft transaksi.
- Rekap tidak mengubah data transaksi.
- Alur pencatatan transaksi utama tetap berjalan.
- Data dummy regression telah dibersihkan.
- Snapshot Catatan dan Dashboard kembali sesuai baseline.

Final regression sign-off: 24/24 PASS.

Dua keterbatasan routing transaksi ambigu telah
didokumentasikan dan tidak menjadi blocker
fitur rekap berdasarkan hasil pengujian lokal.

Implementasi menunggu final review dan pull request.

Status ini bukan pernyataan production-ready.

## 11. Related Documentation

- [AI Worker Documentation](AI_WORKER.md)
- [Backend ChatBot Documentation](../../server/src/services/ChatBot/docs/README.md)

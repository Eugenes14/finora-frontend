# PRODUCT — Finora

## Ringkasan
Finora adalah aplikasi manajemen keuangan personal berbahasa Indonesia yang menggabungkan saldo, transaksi, anggaran, target tabungan, tagihan berulang, analitik, laporan, dan notifikasi dalam satu dashboard. Frontend ini terintegrasi dengan backend `finora-backend` (NestJS + PostgreSQL) melalui API `/api/*` dan cookie sesi; integrasi provider bank/e-wallet masih berupa sandbox simulasi di server.

## Pengguna & Pekerjaan Utama
- Pemilik data keuangan personal yang ingin melihat posisi keuangan, mengendalikan pengeluaran, mencapai target tabungan, dan tidak melewatkan tagihan.
- Tugas utama: masuk/daftar, menghubungkan akun, meninjau dashboard, mencari/memfilter transaksi, mengoreksi data, mencatat transaksi manual/transfer internal, mengatur anggaran, mencatat progres target, mengelola tagihan, membaca analitik & laporan, serta mengatur preferensi dan privasi data.

## Cakupan FSD yang Diimplementasikan (frontend)
- **Akun & Profil (UC-01, 6.3):** registrasi, login, logout, profil, kata sandi, sesi aktif, aktivitas keamanan, preferensi, cloud sync simulasi, ekspor JSON, hapus akun.
- **Multi-Account (FR-01–FR-06):** pemilihan provider bank/e-wallet, informasi izin, simulasi otorisasi, status Pending/Connected/Needs Reauthorization/Error/Disconnected, sinkronisasi (deduplikasi), hubungkan ulang, putuskan, riwayat sinkronisasi.
- **Transaksi (FR-07–FR-11, BR-03):** daftar, detail, pencarian/filter tanggal/akun/kategori/tipe/nominal, koreksi kategori/deskripsi dengan jejak audit, transaksi manual, transfer internal antar akun.
- **Perencanaan (FR-12–FR-23):** anggaran bulanan per kategori/total dengan ambang 80%/100% dan riwayat perbandingan; target tabungan manual dengan milestone dan arsip; tagihan berulang mingguan/bulanan/tahunan dengan pengingat, tandai dibayar (transaksi referensi opsional), lewati periode, nonaktif/arsip.
- **Dashboard & Analytics (5.1–5.2, FR-24–FR-27):** Total Balance, pemasukan/pengeluaran bulanan, tren saldo 1M/3M/6M/1Y, komposisi kategori dengan persentase total 100%, transaksi terbaru, analitik periode dengan perbandingan, drill-down transaksi.
- **Laporan (FR-28–FR-30):** laporan bulanan otomatis sebagai snapshot, laporan historis, perbarui snapshot, ekspor CSV, cetak/PDF.
- **Notifikasi (FR-31–FR-35):** pusat notifikasi in-app, badge belum dibaca, filter, tandai dibaca, deduplikasi, preferensi jenis notifikasi, H- pengingat tagihan, ringkasan harian/mingguan/bulanan opsional.
- **Navigasi & Mobile (2.2):** sidebar web lengkap; bottom nav mobile Beranda/Analitik/Target/Profil; quick actions mobile Send/Top Up/Scan/More sebagai entry point; menu mobile lengkap.
- **Tema & Preferensi:** mata uang IDR, zona waktu, tema terang/gelap, notifikasi, ringkasan berkala.

## Batasan & Keputusan
- Semua data (akun, transaksi, anggaran, target, tagihan, laporan, notifikasi, preferensi, sesi) disimpan di backend PostgreSQL dan diakses lewat API `finora-backend`; tidak ada penyimpanan localStorage untuk data finansial.
- Backend harus berjalan di `http://localhost:4000` (atau `NEXT_PUBLIC_API_URL`) dengan `FRONTEND_ORIGIN=http://localhost:3000` dan kredensial `include` agar cookie sesi `HttpOnly` bekerja.
- Tidak ada perpindahan dana nyata, integrasi bank/e-wallet nyata, atau provider OAuth; alur provider disimulasikan sebagai sandbox di server dan diberi label mode sandbox.
- Mata uang tunggal IDR; transfer internal tidak dihitung sebagai pemasukan/pengeluaran.
- Akun demo bawaan: `dev@developer.com` / `developer` dengan data contoh lengkap (akun, transaksi, anggaran, target, tagihan, notifikasi).
- Semua persentase kategori dibulatkan dengan metode sisa terbesar agar berjumlah 100%; progres target dibatasi 100% pada tampilan.

## Prinsip UX
- Bahasa Indonesia yang jelas, kontrol menyebut aksinya, error menyebut masalah dan pemulihannya.
- Kejujuran mode demo: status, saldo, dan sinkronisasi provider ditandai simulasi.
- Aksesibilitas: label eksplisit, fokus terlihat, modal dengan Escape/scroll lock, dropdown global dengan navigasi keyboard, warna tidak menjadi satu-satunya pembawa makna.

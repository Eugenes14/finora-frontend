# Finora

Implementasi bertahap berdasarkan FSD Finora. **Modul 1: akun dan profil** mencakup registrasi, login, sesi, ubah nama profil dan kata sandi, pencabutan sesi lain setelah kata sandi diganti, serta logout. Dashboard, koneksi bank/e-wallet, serta modul finansial berikutnya belum termasuk pada tahap ini.

## Menjalankan lokal

Prasyarat: Node.js dan PostgreSQL.

1. Buat database PostgreSQL bernama `finora`.
2. Salin `backend/.env.example` menjadi `backend/.env`, lalu sesuaikan `DATABASE_URL` jika perlu.
3. Dari root, jalankan `npm install` dan `npm --prefix backend install`.
4. Terapkan skema database: `npm run migrate:backend`.
5. Jalankan API di terminal pertama: `npm run dev:backend`.
6. Jalankan frontend di terminal kedua: `npm run dev`.
7. Buka `http://localhost:3000`.

API lokal menggunakan port 4000; `NEXT_PUBLIC_API_URL` dapat diatur bila API berjalan di alamat berbeda. Endpoint kesehatan: `http://localhost:4000/health`.

## Struktur

- `src/app`: frontend Next.js
- `backend/src`: API Express
- `backend/schema.sql`: tabel pengguna dan sesi

Password di-hash dengan bcrypt; cookie sesi `HttpOnly`, token sesi disimpan dalam bentuk hash SHA-256, dan route privat memeriksa pemilik sesi. Sesi aktif dapat ditinjau/dicabut dan aktivitas keamanan tercatat di PostgreSQL. Konfigurasi HTTPS produksi tersedia di `deploy/Caddyfile` dan `deploy/README.md`. Sebelum deployment publik, lengkapi verifikasi email, pemulihan password, kebijakan retensi, serta tinjauan keamanan operasional. Integrasi bank/e-wallet memerlukan provider dan izin resmi yang belum ditetapkan pada FSD.

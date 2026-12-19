# Finora API

Backend Modul 1 (akun, sesi, dan profil) menggunakan Node.js, Express, dan PostgreSQL.

## Menjalankan lokal

1. Siapkan PostgreSQL dan buat database `finora`.
2. Salin `.env.example` menjadi `.env`, lalu sesuaikan `DATABASE_URL`.
3. Jalankan `npm install` dari folder ini.
4. Terapkan skema dengan `npm run migrate`.
5. Jalankan API dengan `npm run dev` pada port 4000.
6. Di root aplikasi, jalankan `npm run dev` untuk frontend pada port 3000.

Endpoint: `POST /api/auth/register`, `POST /api/auth/login`, `GET/PATCH /api/auth/me`, `PATCH /api/auth/password`, `GET /api/auth/sessions`, `DELETE /api/auth/sessions/:sessionId`, `GET /api/auth/audit-log`, dan `POST /api/auth/logout`. Sesi menggunakan cookie `HttpOnly`; token sesi hanya disimpan sebagai SHA-256 hash di database. Password disimpan sebagai bcrypt hash. Ganti password memverifikasi password saat ini dan mencabut sesi lain milik pengguna. Aktivitas autentikasi dan perubahan keamanan dicatat di `audit_logs` tanpa menyimpan password atau token.

## Produksi

Gunakan konfigurasi Caddy di `../deploy/Caddyfile` untuk HTTPS, kredensial database terpisah, `NODE_ENV=production`, dan atur `FRONTEND_ORIGIN` ke origin frontend yang tepat. Endpoint ini belum menyediakan verifikasi email atau pemulihan password; keduanya perlu diputuskan sebelum autentikasi digunakan sebagai layanan publik.
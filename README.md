# Finora (Frontend)

Frontend Finora berbasis **Next.js 16 + React 19 + TypeScript + Tailwind CSS v4** yang terintegrasi penuh dengan backend API `finora-backend` (NestJS + PostgreSQL).

## Prasyarat

- Node.js 20+ (disarankan 24).
- Backend `finora-backend` berjalan di `http://localhost:4000` dengan PostgreSQL aktif dan sudah dimigrasi (`npm run migrate`).
- Database `finora` memiliki akun demo hasil migrasi backend: **dev@developer.com** / **developer**.

## Menjalankan lokal

1. Jalankan backend terlebih dahulu di terminal terpisah:

   ```bash
   cd C:\finora-backend
   npm run start:dev
   ```

2. Install dependency & jalankan frontend:

   ```bash
   npm install
   npm run dev
   ```

3. Buka `http://localhost:3000`, lalu masuk dengan akun demo **dev@developer.com** / **developer** atau daftar akun baru.

Konfigurasi opsional di `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

Default API URL adalah `http://localhost:4000`. Backend harus mengizinkan origin frontend (`FRONTEND_ORIGIN=http://localhost:3000`) dan cookie sesi dikirim dengan `credentials: "include"`.

## Struktur

- `src/app`: halaman Next.js (`/masuk`, dashboard, transaksi, akun, analitik, anggaran, target, tagihan, laporan, notifikasi, pengaturan).
- `src/components`: shell/navigasi, provider state (`FinoraProvider`), modal transaksi, chart, dropdown, UI.
- `src/lib/api.ts`: fetch client ke API backend (cookie sesi, parsing error `{ error }`).
- `src/lib/store.ts`: wrapper fungsi API (auth, snapshot `/api/snapshot`, akun, transaksi, budget, goals, bills, notifikasi, laporan, preferensi).
- `src/lib/finance.ts`: tipe data, label, format IDR/tanggal, dan perhitungan tampilan yang selaras dengan backend.

## Script

```bash
npm run dev      # jalankan development server
npm run build    # build produksi + typecheck
npm run lint     # eslint
npm run check    # self-check perhitungan finance
npm run start    # jalankan hasil build
```

## Catatan

- Semua data (akun, transaksi, anggaran, target, tagihan, laporan, notifikasi, preferensi, sesi) disimpan di backend/PostgreSQL; tidak ada lagi penyimpanan localStorage.
- Mode provider bank/e-wallet masih **sandbox simulasi di server backend** dan ditandai jelas di UI Akun; belum integrasi API provider nyata.

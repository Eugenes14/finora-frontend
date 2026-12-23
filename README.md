# Finora

Frontend saja untuk Finora (Modul 1: akun dan profil). Belum ada backend yang berjalan dari repo ini; data akun, sesi, dan aktivitas keamanan disimulasikan di `localStorage` browser sehingga UI bisa dicoba tanpa server API.

## Menjalankan lokal

Prasyarat: Node.js.

1. Jalankan `npm install`.
2. Jalankan `npm run dev`.
3. Buka `http://localhost:3000`.
4. Masuk dengan akun demo bawaan: email **dev@developer.com**, kata sandi **developer** — akun ini langsung memiliki data contoh (3 akun terhubung, transaksi, dan laporan).

Daftar akun baru lewat halaman "Buat akun" bila ingin akun terpisah; akun baru juga otomatis mendapat data contoh. Data demo bisa dihapus dengan membersihkan `localStorage` (key `finora-demo-store`).

## Struktur

- `src/app`: frontend Next.js (halaman akun & profil)

Simulasi autentikasi di browser ini hanya untuk demo frontend — bukan penyimpanan aman. Saat backend tersedia, ganti pemanggilan di `src/app/page.tsx` dengan API sungguhan.

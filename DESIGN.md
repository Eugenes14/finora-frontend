# DESIGN — Finora

Sistem visual yang dikembangkan dari identitas incumbent halaman auth Finora: kertas hangat, hijau hutan dalam, aksen coral, dan tipografi Geist dengan aksen serif italik untuk penekanan editorial.

## Prinsip
- **Operate mode:** dashboard dan modul keuangan mengutamakan keterbacaan, konsistensi, angka tabular, dan state yang jelas (loading, kosong, error, sukses, nonaktif).
- **Satu dunia:** panel gelap hutan untuk angka utama/tren saldo; permukaan kertas hangat untuk pekerjaan; coral hanya untuk aksen dan sinyal penting.
- **Kepadatan terkendali:** kartu berbatas halus, pemisah hairline, label metrik kecil huruf kapital, angka besar dengan tracking rapat.
- **Tema ganda:** semua warna lewat token CSS di `src/app/globals.css`; `:root[data-theme="dark"]` mengubah token, bukan komponen.

## Token Warna (ringkas)
| Peran | Terang | Gelap |
|---|---|---|
| Latar | `--paper #f7f8f3` | `#0f1612` |
| Permukaan | `--surface #ffffff` | `#16211b` |
| Teks utama | `--ink #17231d` | `#eef2e9` |
| Teks sekunder | `--muted #5a685f` | `#a6b4a8` |
| Hutan utama | `--forest #183c2d` | `#21513a` |
| Sage | `--sage #63836f` | `#8fb29a` |
| Coral | `--coral #e57852` | `#e57852` |
| Sukses/bahaya/peringatan | `--success-soft/-ink`, `--danger-soft/-ink`, `--warning-soft/-ink` | token varian gelap |

Kategori pengeluaran: Food & Beverage `#e57852`, Transport `#2f6b4a`, Shopping `#c9a24b`, Others `#7b93a0`.

## Tipografi
- Font UI: Geist Sans (next/font), angka uang memakai `font-variant-numeric: tabular-nums`.
- Judul halaman: clamp 28–36px, weight 600, tracking -0.025em; penekanan memakai `<em>` Georgia italic warna sage.
- Label metrik: 9–10px uppercase tracking 0.04–0.1em; body 11–13px; tidak ada teks di bawah 9px untuk informasi penting.

## Layout & Navigasi
- Shell: sidebar gelap tetap 252px (>=1025px), konten maksimal 1280px; <=1024px sidebar hilang, header mobile sticky, bottom nav 4 item (Beranda, Analitik, Target, Profil) + menu modal lengkap dan quick actions dashboard.
- Grid responsif: 2 kolom desktop untuk kartu anggaran/target/akun, stack 1 kolom di layar sempit; tabel berubah menjadi kartu di transaksi; tabel lain dapat digulir horizontal.

## Komponen Kunci
- **Panel:** radius 16px, border `--line`, shadow lembut ber-offset.
- **Tombol:** primary hutan, secondary permukaan bergaris, ghost, danger; tinggi 40px (34px small), radius 10px.
- **Badge status:** pill ber-tint dengan dot; sukses/peringatan/bahaya/info/netral/coral.
- **Dropdown global (`Dropdown.tsx`):** trigger bergaya input, menu portal fixed dengan posisi otomatis atas/bawah, lebar mengikuti viewport, grup opsi, highlight keyboard, check terpilih, animasi 140ms; semua select aplikasi memakainya.
- **Modal:** portal ke body, overlay gelap, Escape/klik luar (kecuali saat proses berjalan), fokus awal, bottom-sheet di <=600px.
- **Chart SVG buatan sendiri:** `BalanceAreaChart`, `CashflowBars`, `DonutChart`; lebar diukur via ResizeObserver, tooltip HTML, label sumbu adaptif, warna mengikuti token; sumbu memakai format ringkas `jt/rb`.
- **Toast:** bawah tengah, hijau hutan (error merah), ikon, auto hilang 3,4 detik.
- **Empty state:** dashed border, ikon tile sage, judul + penjelasan + CTA.

## Gerak
- Satu gerak masuk halaman (fade + translateY 7px, 380ms), modal/dropdown/toast dengan easing eksponensial; semua animasi dinonaktifkan oleh `prefers-reduced-motion`.

## Aksesibilitas
- Fokus global `:focus-visible` coral 2px; kontras teks sekunder >=4.5:1 pada latar terang dan gelap; ikon dekoratif `aria-hidden`; chart punya `role="img"` + `aria-label`; tabel memakai caption tersembunyi; dropdown `aria-haspopup="listbox"`, `aria-expanded`, `role="option"`, navigasi panah/Enter/Escape.
- Print: `.app-chrome` dan `.no-print` disembunyikan, area laporan dicetak penuh (`@media print`).

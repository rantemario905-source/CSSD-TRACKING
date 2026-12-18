# AGENTS.md — CSSD Tracing (RSUD Aji Muhammad Idris)

Panduan kerja untuk agen/developer pada repositori ini. Baca seluruh aturan
sebelum mengubah kode, database, atau melakukan push.

## Ringkasan Proyek

Aplikasi web **CSSD Tracing** untuk mencatat alur sterilisasi set alat medis di
Instalasi Sterilisasi Sentral (CSSD) RSUD Aji Muhammad Idris, mengikuti 10 tahap:

`received → sorting → washing → drying → packaging → sterilized → stored → distributed → opened → returned`

- **Frontend**: React 18 + Vite 7 + Tailwind CSS 3 + React Router 7 (JavaScript/.jsx)
- **Backend**: Supabase (Postgres + Auth + Storage), tanpa server sendiri
- **Deploy**: GitHub Pages via GitHub Actions
- **Repo**: `https://github.com/rantemario905-source/CSSD-TRACKING.git` (branch `main`)
- **URL aplikasi**: `https://rantemario905-source.github.io/CSSD-TRACKING/`
- **Referensi pola**: repo `D:\TRAE\PRESISI AMI` (hanya baca, tidak boleh ditulis)

## Aturan Pengguna (Ledger)

Setiap aturan baru dari pengguna **wajib dicatat** di tabel ini sebelum/saat
dikerjakan. Jangan menghapus aturan lama; ubah status bila dicabut.

| Tanggal | Aturan | Status |
|---|---|---|
| 18 Des 2026 | Ikuti pola repo PRESISI AMI: migrasi SQL bernomor di `supabase/migrations/`, dijalankan manual di Supabase SQL Editor. | Aktif |
| 18 Des 2026 | RLS diaktifkan pada semua tabel; penulisan data hanya melalui RPC `SECURITY DEFINER`; frontend hanya memakai publishable key (`sb_publishable_…`), tidak pernah secret key. | Aktif |
| 18 Des 2026 | Jangan pernah meng-commit `.env` atau rahasia apa pun. | Aktif |
| 18 Des 2026 | Asisten boleh melakukan commit dan push langsung ke GitHub bila diminta pengguna. | Aktif |
| 18 Des 2026 | Setiap aturan baru dari pengguna wajib dicatat di AGENTS.md. | Aktif |
| 18 Des 2026 | Push hanya ke `https://github.com/rantemario905-source/CSSD-TRACKING.git`; verifikasi remote sebelum setiap push; jangan pernah push ke PRESISI-AMI atau repo lain. | Aktif |
| 18 Des 2026 | Jangan pernah menulis/mengubah file di `D:\TRAE\PRESISI AMI` (hanya referensi baca). | Aktif |
| 18 Des 2026 | Pasang hook `.git/hooks/pre-push` yang menolak push selain ke repo CSSD-TRACKING. | Aktif |
| 18 Des 2026 | UI berbahasa Indonesia, profesional, anti-AI-slop, mengikuti Web Interface Guidelines: login berupa form sederhana (dropdown ruangan + kata sandi), sidebar desktop 220 px, navigasi bawah di mobile (CSSD: Scan · Papan · Batch · Laporan; unit: Beranda · Proses · Papan), target sentuh ≥44 px, fokus terlihat, `aria-label`, tanpa ikon emoji, satu aksen `#1170B3`, border 1 px, CSS cetak. | Aktif |
| 18 Des 2026 | Satu akun bersama per ruangan (`cssd`, `ugd`, `ponek`, `poliklinik`, `rawat_inap`) + `admin`. Email akun `<kode>@rsud-ami.local`. Petugas dipilih dari daftar petugas aktif dan diingat per perangkat. | Aktif |
| 18 Des 2026 | Checklist alat di semua tahap dalam keadaan tercentang semua. Indikator kimia dicatat per set/pack. QR `PKT-YYMMDD-#####` dicetak saat pengemasan (label kemasan luar, dicetak ulang tiap siklus). | Aktif |
| 18 Des 2026 | Lembar putaran dicetak 2 salinan (Arsip CSSD & Unit Pengguna), memuat 8 tahap + baris tanggal pengambilan unit dan tanggal pengembalian. | Aktif |
| 18 Des 2026 | Kode downtime `DT-YYMMDD-###`, kode batch `B-YYMMDD-###`. | Aktif |
| 18 Des 2026 | Foto alat rusak diambil dari kamera HP, dikompres di sisi klien, disimpan di bucket privat `foto-cssd`. | Aktif |
| 18 Des 2026 | Laporan harian, mingguan, dan bulanan; laporan bulanan memuat monitoring indikator mutu. | Aktif |
| 18 Des 2026 | CSSD dapat mengelola petugas (ruangan sendiri; admin semua ruangan) dan set alat beserta isi set. | Aktif |
| 18 Des 2026 | Setiap perubahan harus dipastikan tidak ada bug/error: jalankan lint, test, dan build sebelum selesai. | Aktif |

## Arsitektur Database

- 11 tabel: `ruangan`, `akun`, `petugas`, `set_alat`, `isi_set`, `tahap`, `batch`, `putaran`, `catatan_tahap`, `foto`, `downtime`.
- Migrasi dijalankan manual berurutan di Supabase SQL Editor:
  1. `01_tabel.sql` — tabel & sequence
  2. `02_fungsi.sql` — helper peran, `profil_saya()`, trigger `handle_new_user()` (email lokal menentukan peran/ruangan)
  3. `03_index.sql` — index & unique constraint (satu batch berjalan, satu downtime terbuka, nama petugas unik per ruangan, nama alat unik per set)
  4. `04_rls.sql` — RLS semua tabel; `authenticated` hanya SELECT; `anon` tanpa akses
  5. `05_rpc.sql` — semua RPC penulisan (`SECURITY DEFINER`, hak eksekusi hanya `authenticated`)
  6. `06_seed.sql` — ruangan & 10 tahap (tanpa data set palsu)
  7. `07_storage.sql` — bucket privat `foto-cssd` + policy CSSD/admin
- RPC utama: `mulai_putaran`, `proses_tahap`, `mulai_batch`, `selesai_batch`, `mulai_downtime`, `selesaikan_downtime`, `selesaikan_pemeriksaan`, `simpan_petugas`, `simpan_set_alat`, `simpan_isi_set`, `hapus_isi_set`.
- Aturan tahap di `proses_tahap`: berurutan ketat; `received` hanya via `mulai_putaran`; unit hanya `opened`/`returned` pada set milik ruangannya; petugas harus aktif dan (kecuali admin) satu ruangan dengan akun; `packaging` wajib `kemasan ∈ {kertas, pouch, container}`; `sterilized` wajib batch berjalan + boolean indikator kimia; indikator gagal menandai `perlu_diperiksa` dan mewajibkan kemas ulang (`packaging` transisi mandiri) sebelum `sterilized` berikutnya; `distributed` wajib ruangan unit aktif; `opened`/`returned` dengan temuan wajib catatan; `returned` menonaktifkan putaran; path foto wajib `putaran/<id>/…`.
- Putaran aktif + putaran yang `perlu_diperiksa` ditampilkan di Papan Status.
- Perubahan skema **selalu** ditambahkan sebagai file migrasi baru bernomor; jangan mengubah migrasi lama yang sudah dijalankan di produksi.

## Struktur Frontend

- `src/App.jsx` — router + basename dari `BASE_URL`; halaman cetak (`/cetak/label/:id`, `/cetak/putaran/:id`) dimuat lazy dan hanya untuk `cssd`/`admin`.
- `src/pages/` — `Login`, `Beranda`, `Proses`, `Papan`, `Batch`, `Downtime`, `Laporan`, `Kelola`, `CetakLabel`, `CetakPutaran`, `NotFound`.
- `src/components/` — `AppShell` (sidebar 220 px + nav bawah mobile), `ProtectedRoute`, `ModalPilihPetugas`, `ScanKamera` (dynamic import `html5-qrcode`), `QrKode`, `DaftarRiwayat`, `KopCetak`, `ErrorBoundary`, primitif `ui/`.
- `src/context/` — `AuthContext` (sesi + profil via `profil_saya()`), `PetugasContext` (petugas aktif + pilihan per perangkat, auto-buka modal pemilih).
- `src/services/cssdService.js` — semua akses data Supabase dan unggah foto; `authService.js` untuk autentikasi.
- `src/utils/` — `supabaseClient.js`, `format.js`, `tahap.js`, `putaran.js`, `galat.js` (`pesanGalat`), `gambar.js` (`kompresGambar`).
- Routing peran: `/batch`, `/downtime`, `/laporan`, `/kelola`, `/cetak/*` → `cssd`/`admin`; `/`, `/proses`, `/papan`, `/login` → semua peran.
- Tampilan cetak memakai kelas di `src/index.css`: `.area-cetak`, `.label-stiker` (70×38 mm), `.lembar-putaran`, `.lembar-laporan`, `.kop-cetak`, `.tabel-cetak`, `.ttd-cetak`, `.tanpa-cetak`.
- Halaman cetak diblokir bila `tanggal_kemas` belum ada (belum melewati pengemasan).

## Alur Kerja Rilis

1. `npm run lint`, `npm test`, `npm run build` harus bersih.
2. Sebelum push: `git remote -v` harus menunjuk ke `https://github.com/rantemario905-source/CSSD-TRACKING.git`, dan hook `.git/hooks/pre-push` aktif.
3. Commit dengan pesan jelas (Bahasa Indonesia), lalu `git push -u origin main`.
4. GitHub Actions (`deploy.yml`) menjalankan lint → test → build dengan:
   - `VITE_SUPABASE_URL` tetap: `https://sbuotncufwwkpktfeqjz.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` dari secret repo **hanya** publishable key
   - `VITE_BASE_PATH: /CSSD-TRACKING/`
   lalu membuat `404.html`, `.nojekyll`, dan men-deploy ke Pages.

## Hal yang Harus Dilakukan Pengguna (di luar kode)

1. Tempel migrasi `01`–`07` berurutan di Supabase SQL Editor.
2. Tambahkan GitHub Actions secret `VITE_SUPABASE_ANON_KEY` (publishable key).
3. Atur Settings → Pages → Source ke **GitHub Actions**.
4. Buat pengguna Auth: `admin@rsud-ami.local`, `cssd@rsud-ami.local`, `ugd@rsud-ami.local`, `ponek@rsud-ami.local`, `poliklinik@rsud-ami.local`, `rawat_inap@rsud-ami.local`.
5. Tambahkan petugas dan set alat + isi set melalui menu **Kelola**.

## Verifikasi

```powershell
npm run lint
npm test
npm run build
```

Uji SQL lokal (opsional, di luar repo) memakai Postgres 16 dan harness `uji.sql`
yang mencakup seluruh RPC & RLS. Jangan meng-commit file harness.

## Catatan

- Jangan pernah menaruh secret key Supabase (`sb_secret_…`) di repo, workflow, atau frontend.
- Jangan menulis ke `D:\TRAE\PRESISI AMI`.
- Referensi kuesioner: `docs/Kuesioner-Alur-CSSD.docx`.

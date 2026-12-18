# CSSD Tracing — RSUD Aji Muhammad Idris

Aplikasi web pencatatan alur sterilisasi set alat medis di Instalasi Sterilisasi
Sentral (CSSD) RSUD Aji Muhammad Idris. Setiap set dilacak melalui 10 tahap per
siklus:

`Penerimaan → Sortir & Pemeriksaan → Pencucian & Disinfeksi → Pengeringan → Pengemasan & Pelabelan → Sterilisasi → Penyimpanan → Distribusi ke Unit → Dibuka di Unit → Dikembalikan ke CSSD`

## Fitur

- **Proses tahap** dengan checklist alat di setiap tahap (tercentang semua secara
  default), scan QR lewat kamera HP atau kode manual.
- **Label QR** `PKT-YYMMDD-#####` (70 × 38 mm, kemasan luar) dan **lembar putaran**
  2 salinan A4 (Arsip CSSD & Unit Pengguna) berisi 8 tahap, tanggal pengambilan
  unit, tanggal pengembalian, catatan downtime, dan kolom tanda tangan.
- **Indikator kimia** per set: bila gagal, set wajib dikemas ulang lalu
  disterilisasi ulang.
- **Batch sterilisasi** `B-YYMMDD-###` (hanya satu batch berjalan; default
  Tuttnauer 3870EA, 134 °C, 2,1 bar, 18 menit).
- **Downtime** `DT-YYMMDD-###` dengan timer berjalan.
- **Temuan & foto**: foto alat rusak dari kamera HP dikompres di browser dan
  disimpan di bucket privat Supabase (`foto-cssd`).
- **Papan status** seluruh putaran dengan filter tahap, pencarian, dan tindak
  lanjut temuan.
- **Laporan harian, mingguan, dan bulanan** (bulanan memuat indikator mutu) siap
  cetak A4.
- **Kelola** petugas dan set alat beserta isi set.
- **Akun bersama per ruangan**: `cssd`, `ugd`, `ponek`, `poliklinik`,
  `rawat_inap`, dan `admin`. Petugas yang bertugas dipilih setelah login dan
  diingat per perangkat.

## Teknologi

- React 18 + Vite 7 + Tailwind CSS 3 + React Router 7
- Supabase (Postgres + Auth + Storage) — akses tulis hanya lewat RPC
  `SECURITY DEFINER`, RLS di semua tabel
- GitHub Pages (deploy via GitHub Actions)

## Setup Database (Supabase)

Buka **Supabase Dashboard → SQL Editor** untuk project
`https://sbuotncufwwkpktfeqjz.supabase.co`, lalu tempel dan jalankan isi file
berikut **berurutan** (tunggu "Success" sebelum lanjut):

1. `supabase/migrations/01_tabel.sql` — tabel & sequence
2. `supabase/migrations/02_fungsi.sql` — helper peran, profil, trigger akun
3. `supabase/migrations/03_index.sql` — index & unique constraint
4. `supabase/migrations/04_rls.sql` — Row Level Security & policy baca
5. `supabase/migrations/05_rpc.sql` — semua RPC penulisan
6. `supabase/migrations/06_seed.sql` — ruangan CSSD + 4 unit & 10 tahap
7. `supabase/migrations/07_storage.sql` — bucket privat `foto-cssd`

### Pengguna Auth

Buat pengguna di **Authentication → Users** (email + kata sandi, centang
*Auto Confirm User*). Trigger database otomatis memetakan email ke peran dan
ruangan:

| Email | Peran |
|---|---|
| `admin@rsud-ami.local` | admin (semua ruangan) |
| `cssd@rsud-ami.local` | CSSD |
| `ugd@rsud-ami.local` | unit UGD |
| `ponek@rsud-ami.local` | unit Ponek |
| `poliklinik@rsud-ami.local` | unit Poliklinik |
| `rawat_inap@rsud-ami.local` | unit Rawat Inap |

Setelah login pertama, tambahkan daftar petugas dan set alat beserta isi set
melalui menu **Kelola** (atau minta admin menambahkannya).

## Menjalankan Lokal

Prasyarat: Node.js 20+ (disarankan 22) dan npm.

```powershell
npm install
Copy-Item .env.example .env
# isi .env:
# VITE_SUPABASE_URL=https://sbuotncufwwkpktfeqjz.supabase.co
# VITE_SUPABASE_ANON_KEY=<publishable key dari Project Settings → API Keys>
npm run dev
```

Hanya gunakan **publishable key** (`sb_publishable_…`) di frontend. Jangan
pernah memakai secret key atau meng-commit file `.env`.

### Perintah lain

```powershell
npm run lint      # ESLint
npm test          # node --test (tes fungsi murni)
npm run build     # build produksi ke dist/
npm run preview   # pratinjau hasil build
```

## Deploy ke GitHub Pages

Workflow `.github/workflows/deploy.yml` sudah berisi URL project Supabase
(`VITE_SUPABASE_URL`) dan `VITE_BASE_PATH: /CSSD-TRACKING/`.

1. Di repo GitHub `rantemario905-source/CSSD-TRACKING`, buka **Settings →
   Secrets and variables → Actions**, tambahkan secret:
   - `VITE_SUPABASE_ANON_KEY` = publishable key Supabase
2. Buka **Settings → Pages → Build and deployment → Source** pilih
   **GitHub Actions**.
3. Push ke branch `main` (atau jalankan workflow manual). Workflow menjalankan
   lint, test, build, membuat `404.html` untuk rute SPA, `.nojekyll`, lalu
   deploy.
4. Aplikasi tersedia di:
   `https://rantemario905-source.github.io/CSSD-TRACKING/`

## Struktur Singkat

```
supabase/migrations/   migrasi SQL 01–07 (dijalankan manual di SQL Editor)
src/
  App.jsx              router, proteksi rute, lazy halaman cetak
  pages/               Login, Beranda, Proses, Papan, Batch, Downtime,
                       Laporan, Kelola, CetakLabel, CetakPutaran, NotFound
  components/          AppShell, ProtectedRoute, ModalPilihPetugas, ScanKamera,
                       QrKode, DaftarRiwayat, KopCetak, ui/
  context/             AuthContext, PetugasContext
  services/            authService, cssdService
  utils/               supabaseClient, format, tahap, putaran, galat, gambar
  index.css            token & gaya cetak (label, lembar putaran, laporan)
tests/                 tes node --test untuk fungsi murni
docs/                  kuesioner alur CSSD (sumber kebutuhan)
.github/workflows/     deploy.yml (GitHub Pages)
```

## Aturan Alur Penting

- Semua 10 tahap berurutan; `received` dibuat lewat "Terima Set Baru" yang
  menghasilkan kode putaran & QR.
- Unit pengguna hanya dapat mencatat `opened` (dibuka) dan `returned`
  (dikembalikan) untuk set milik ruangannya.
- Saat `packaging` pilih kemasan (kertas/pouch/container). Label QR & lembar
  putaran dapat dicetak setelah tahap ini.
- Saat `sterilized` pilih batch berjalan dan hasil indikator kimia. Bila gagal,
  set tetap di pengemasan; lakukan kemas ulang (label dicetak ulang) lalu
  sterilisasi ulang. Bila lulus, masa berlaku dihitung dari waktu sterilisasi.
- Saat `opened`, `returned`, atau `sorting` dengan temuan, catatan wajib diisi;
  foto alat rusak dapat dilampirkan saat sortir.
- Downtime hanya boleh satu yang berjalan; selesaikan sebelum mencatat yang
  baru.
- Putaran yang `perlu_diperiksa` ditandai di Papan Status sampai petugas CSSD
  menyelesaikan pemeriksaan.

Lihat `AGENTS.md` untuk aturan kerja pengembangan dan riwayat keputusan.

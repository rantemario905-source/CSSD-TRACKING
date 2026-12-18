-- ==========================================================================
-- 01 — TABEL DASAR (11 tabel)
-- Jalankan blok ini di Supabase SQL Editor, tunggu sampai "Success",
-- baru lanjut ke file 02_fungsi.sql.
-- Zona waktu acuan: Asia/Makassar (WITA).
-- ==========================================================================

-- Urutan nomor kode putaran / batch / downtime (aman untuk banyak pengguna)
create sequence if not exists public.putaran_nomor_seq;
create sequence if not exists public.batch_nomor_seq;
create sequence if not exists public.downtime_nomor_seq;

-- 1. Ruangan: CSSD + unit pelayanan (UGD, Ponek, Poliklinik, Rawat Inap)
create table if not exists public.ruangan (
  id     bigint generated always as identity primary key,
  kode   text not null unique,
  nama   text not null,
  jenis  text not null default 'unit' check (jenis in ('cssd', 'unit')),
  aktif  boolean not null default true
);

-- 2. Akun: pemetaan 1 akun Supabase Auth ke peran & ruangan
create table if not exists public.akun (
  id           uuid primary key references auth.users (id) on delete cascade,
  ruangan_id   bigint references public.ruangan (id),
  role         text not null default 'unit' check (role in ('admin', 'cssd', 'unit')),
  nama         text,
  dibuat_pada  timestamptz not null default now()
);

-- 3. Petugas: nama + NIK orang yang dipilih di dalam akun bersama
create table if not exists public.petugas (
  id           bigint generated always as identity primary key,
  ruangan_id   bigint not null references public.ruangan (id),
  nama         text not null check (length(btrim(nama)) > 0),
  nik          text,
  aktif        boolean not null default true,
  dibuat_pada  timestamptz not null default now()
);

-- 4. Set alat (tray) — nama & kode tetap, dipakai berulang tiap putaran
create table if not exists public.set_alat (
  id           bigint generated always as identity primary key,
  kode         text not null unique check (length(btrim(kode)) > 0),
  nama         text not null check (length(btrim(nama)) > 0),
  aktif        boolean not null default true,
  dibuat_pada  timestamptz not null default now()
);

-- 5. Isi set: daftar alat + jumlah → sumber checklist di semua tahap
create table if not exists public.isi_set (
  id         bigint generated always as identity primary key,
  set_id     bigint not null references public.set_alat (id) on delete cascade,
  nama_alat  text not null check (length(btrim(nama_alat)) > 0),
  jumlah     integer not null default 1 check (jumlah > 0),
  urutan     integer not null default 0
);

-- 6. Tahap alur (10 tahap, berurutan)
create table if not exists public.tahap (
  kode    text primary key check (kode in (
            'received', 'sorting', 'washing', 'drying', 'packaging',
            'sterilized', 'stored', 'distributed', 'opened', 'returned'
          )),
  nama    text not null,
  urutan  integer not null unique check (urutan > 0)
);

-- 7. Batch sterilisasi (satu kali mesin autoclave berjalan)
create table if not exists public.batch (
  id             bigint generated always as identity primary key,
  kode           text not null unique,
  mesin          text not null default 'Tuttnauer 3870EA',
  muatan         text not null default '',
  suhu           numeric(5, 1),
  tekanan        numeric(4, 2),
  durasi_menit   integer check (durasi_menit is null or durasi_menit > 0),
  tanggal        date not null default ((now() at time zone 'Asia/Makassar')::date),
  status         text not null default 'berjalan' check (status in ('berjalan', 'selesai')),
  petugas_id     bigint references public.petugas (id),
  dibuat_oleh    uuid references public.akun (id),
  dibuat_pada    timestamptz not null default now(),
  selesai_pada   timestamptz
);

-- 8. Putaran: satu episode siklus untuk satu set (kode = isi QR pada label)
create table if not exists public.putaran (
  id                bigint generated always as identity primary key,
  kode              text not null unique,
  set_id            bigint not null references public.set_alat (id),
  batch_id          bigint references public.batch (id),
  ruangan_id        bigint references public.ruangan (id), -- unit tujuan saat distribusi
  kemasan           text check (kemasan is null or kemasan in ('kertas', 'pouch', 'container')),
  indikator_lulus   boolean,
  tanggal_kemas     timestamptz,
  tanggal_steril    timestamptz,
  berlaku_sampai    timestamptz,
  tahap_sekarang    text not null default 'received' references public.tahap (kode),
  perlu_diperiksa   boolean not null default false,
  catatan_periksa   text,
  diperiksa_pada    timestamptz,
  aktif             boolean not null default true,
  dibuat_oleh       uuid references public.akun (id),
  dibuat_pada       timestamptz not null default now(),
  diperbarui_pada   timestamptz not null default now()
);

-- 9. Catatan tahap: append-only (tidak pernah di-update / dihapus)
create table if not exists public.catatan_tahap (
  id           bigint generated always as identity primary key,
  putaran_id   bigint not null references public.putaran (id),
  tahap_kode   text not null references public.tahap (kode),
  petugas_id   bigint not null references public.petugas (id),
  akun_id      uuid references public.akun (id),
  waktu        timestamptz not null default now(),
  meta         jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object')
);

-- 10. Foto temuan (foto alat rusak) — file di Supabase Storage bucket foto-cssd
create table if not exists public.foto (
  id             bigint generated always as identity primary key,
  putaran_id     bigint not null references public.putaran (id),
  nama_alat      text,
  path           text not null,
  keterangan     text,
  diunggah_oleh  uuid references public.akun (id),
  dibuat_pada    timestamptz not null default now()
);

-- 11. Downtime: waktu henti operasional (mesin error, listrik, air, lain-lain)
create table if not exists public.downtime (
  id           bigint generated always as identity primary key,
  kode         text not null unique,
  mulai        timestamptz not null default now(),
  selesai      timestamptz,
  penyebab     text not null check (penyebab in ('mesin_error', 'listrik', 'air', 'lain')),
  catatan      text,
  petugas_id   bigint references public.petugas (id),
  dibuat_oleh  uuid references public.akun (id),
  dibuat_pada  timestamptz not null default now(),
  check (selesai is null or selesai > mulai)
);

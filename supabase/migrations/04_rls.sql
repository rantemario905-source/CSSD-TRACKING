-- ==========================================================================
-- 04 — ROW LEVEL SECURITY (RLS) & POLICY
-- Syarat: 01, 02, dan 03 sudah sukses.
-- Prinsip: klien hanya boleh MEMBACA sesuai haknya. Semua penulisan data
--          lewat RPC SECURITY DEFINER di 05_rpc.sql.
-- ==========================================================================

alter table public.ruangan        enable row level security;
alter table public.akun           enable row level security;
alter table public.petugas        enable row level security;
alter table public.set_alat       enable row level security;
alter table public.isi_set        enable row level security;
alter table public.tahap          enable row level security;
alter table public.batch          enable row level security;
alter table public.putaran        enable row level security;
alter table public.catatan_tahap  enable row level security;
alter table public.foto           enable row level security;
alter table public.downtime       enable row level security;

-- --------------------------------------------------------------------------
-- Hak tabel: buang semua hak tulis langsung; sisakan SELECT untuk login.
-- --------------------------------------------------------------------------
revoke all on table
  public.ruangan, public.akun, public.petugas, public.set_alat, public.isi_set,
  public.tahap, public.batch, public.putaran, public.catatan_tahap,
  public.foto, public.downtime
from anon, authenticated;

grant select on table
  public.ruangan, public.akun, public.petugas, public.set_alat, public.isi_set,
  public.tahap, public.batch, public.putaran, public.catatan_tahap,
  public.foto, public.downtime
to authenticated;

revoke all on sequence
  public.putaran_nomor_seq, public.batch_nomor_seq, public.downtime_nomor_seq
from anon, authenticated;

-- --------------------------------------------------------------------------
-- ruangan: semua staf login boleh membaca daftar ruangan
-- --------------------------------------------------------------------------
drop policy if exists "ruangan_baca" on public.ruangan;
create policy "ruangan_baca" on public.ruangan
  for select to authenticated
  using (true);

-- --------------------------------------------------------------------------
-- akun: baca baris sendiri; admin boleh membaca semua
-- --------------------------------------------------------------------------
drop policy if exists "akun_baca" on public.akun;
create policy "akun_baca" on public.akun
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- --------------------------------------------------------------------------
-- petugas: cssd/admin semua; unit hanya ruangan sendiri
-- --------------------------------------------------------------------------
drop policy if exists "petugas_baca" on public.petugas;
create policy "petugas_baca" on public.petugas
  for select to authenticated
  using (public.is_cssd() or ruangan_id = public.ruangan_saya());

-- --------------------------------------------------------------------------
-- master alat & tahap: boleh dibaca semua staf login
-- --------------------------------------------------------------------------
drop policy if exists "set_alat_baca" on public.set_alat;
create policy "set_alat_baca" on public.set_alat
  for select to authenticated
  using (true);

drop policy if exists "isi_set_baca" on public.isi_set;
create policy "isi_set_baca" on public.isi_set
  for select to authenticated
  using (true);

drop policy if exists "tahap_baca" on public.tahap;
create policy "tahap_baca" on public.tahap
  for select to authenticated
  using (true);

-- --------------------------------------------------------------------------
-- batch: boleh dibaca semua staf login (dipakai pada label & riwayat pack)
-- --------------------------------------------------------------------------
drop policy if exists "batch_baca" on public.batch;
create policy "batch_baca" on public.batch
  for select to authenticated
  using (true);

-- --------------------------------------------------------------------------
-- putaran: cssd/admin semua; unit hanya putaran yang ditujukan ke ruangannya
-- --------------------------------------------------------------------------
drop policy if exists "putaran_baca" on public.putaran;
create policy "putaran_baca" on public.putaran
  for select to authenticated
  using (
    public.is_cssd()
    or (ruangan_id is not null and ruangan_id = public.ruangan_saya())
  );

-- --------------------------------------------------------------------------
-- catatan_tahap: append-only; baca sesuai hak putaran
-- --------------------------------------------------------------------------
drop policy if exists "catatan_baca" on public.catatan_tahap;
create policy "catatan_baca" on public.catatan_tahap
  for select to authenticated
  using (
    public.is_cssd()
    or exists (
      select 1 from public.putaran p
       where p.id = catatan_tahap.putaran_id
         and p.ruangan_id = public.ruangan_saya()
    )
  );

-- --------------------------------------------------------------------------
-- foto: hanya cssd/admin
-- --------------------------------------------------------------------------
drop policy if exists "foto_baca" on public.foto;
create policy "foto_baca" on public.foto
  for select to authenticated
  using (public.is_cssd());

-- --------------------------------------------------------------------------
-- downtime: hanya cssd/admin
-- --------------------------------------------------------------------------
drop policy if exists "downtime_baca" on public.downtime;
create policy "downtime_baca" on public.downtime
  for select to authenticated
  using (public.is_cssd());

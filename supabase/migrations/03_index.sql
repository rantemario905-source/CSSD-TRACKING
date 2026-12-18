-- ==========================================================================
-- 03 — INDEX & UNIQUE CONSTRAINT
-- Syarat: 01_tabel.sql sudah sukses.
-- ==========================================================================

-- Petugas: nama unik per ruangan (tidak peka huruf besar/kecil)
create unique index if not exists uq_petugas_nama
  on public.petugas (ruangan_id, lower(btrim(nama)));
create index if not exists idx_petugas_ruangan
  on public.petugas (ruangan_id, aktif);

-- Isi set: nama alat unik dalam satu set
create unique index if not exists uq_isi_set_nama
  on public.isi_set (set_id, lower(btrim(nama_alat)));
create index if not exists idx_isi_set_set
  on public.isi_set (set_id, urutan);

-- Batch
create index if not exists idx_batch_status
  on public.batch (status, tanggal desc);
create index if not exists idx_batch_tanggal
  on public.batch (tanggal desc);

-- Hanya satu batch yang boleh berstatus berjalan (1 autoclave)
create unique index if not exists uq_batch_berjalan
  on public.batch ((status))
  where status = 'berjalan';

-- Putaran
create index if not exists idx_putaran_aktif_tahap
  on public.putaran (aktif, tahap_sekarang);
create index if not exists idx_putaran_set
  on public.putaran (set_id);
create index if not exists idx_putaran_batch
  on public.putaran (batch_id);
create index if not exists idx_putaran_ruangan
  on public.putaran (ruangan_id);
create index if not exists idx_putaran_diperbarui
  on public.putaran (diperbarui_pada desc);
create index if not exists idx_putaran_dibuat
  on public.putaran (dibuat_pada desc);
create index if not exists idx_putaran_perlu_diperiksa
  on public.putaran (perlu_diperiksa) where perlu_diperiksa;

-- Catatan tahap (append-only)
create index if not exists idx_catatan_putaran_waktu
  on public.catatan_tahap (putaran_id, waktu);
create index if not exists idx_catatan_waktu
  on public.catatan_tahap (waktu desc);
create index if not exists idx_catatan_tahap
  on public.catatan_tahap (tahap_kode);
create index if not exists idx_catatan_petugas
  on public.catatan_tahap (petugas_id);

-- Foto temuan
create index if not exists idx_foto_putaran
  on public.foto (putaran_id);

-- Downtime: hanya boleh ada satu downtime terbuka pada satu waktu
create index if not exists idx_downtime_mulai
  on public.downtime (mulai desc);
create unique index if not exists uq_downtime_terbuka
  on public.downtime ((selesai is null))
  where selesai is null;

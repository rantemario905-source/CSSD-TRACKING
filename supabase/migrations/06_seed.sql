-- ==========================================================================
-- 06 — SEED DATA DASAR
-- Syarat: 01–05 sudah sukses.
-- Berisi ruangan (CSSD + 4 unit) dan 10 tahap alur.
-- Set alat, isi set, dan petugas diisi lewat aplikasi (menu Kelola)
-- atau SQL Editor. Tidak ada data set contoh agar tidak ada data palsu.
-- ==========================================================================

insert into public.ruangan (kode, nama, jenis, aktif) values
  ('cssd',       'Instalasi CSSD', 'cssd', true),
  ('ugd',        'UGD',            'unit', true),
  ('ponek',      'Ponek',          'unit', true),
  ('poliklinik', 'Poliklinik',     'unit', true),
  ('rawat_inap', 'Rawat Inap',     'unit', true)
on conflict (kode) do update
  set nama  = excluded.nama,
      jenis = excluded.jenis,
      aktif = excluded.aktif;

insert into public.tahap (kode, nama, urutan) values
  ('received',    'Penerimaan Set Kotor',    1),
  ('sorting',     'Sortir & Pemeriksaan',    2),
  ('washing',     'Pencucian & Disinfeksi',  3),
  ('drying',      'Pengeringan',             4),
  ('packaging',   'Pengemasan & Pelabelan',  5),
  ('sterilized',  'Sterilisasi',             6),
  ('stored',      'Penyimpanan',             7),
  ('distributed', 'Distribusi ke Unit',      8),
  ('opened',      'Dibuka di Unit',          9),
  ('returned',    'Dikembalikan ke CSSD',    10)
on conflict (kode) do update
  set nama   = excluded.nama,
      urutan = excluded.urutan;

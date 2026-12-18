-- ==========================================================================
-- 07 — STORAGE FOTO TEMUAN (bucket privat foto-cssd)
-- Syarat: 01–06 sudah sukses.
-- Hanya akun cssd/admin yang boleh mengunggah, membaca, dan menghapus foto.
-- Foto diakses lewat signed URL (bukan URL publik).
-- ==========================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'foto-cssd',
  'foto-cssd',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public             = false,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "foto_cssd_unggah" on storage.objects;
create policy "foto_cssd_unggah" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'foto-cssd' and public.is_cssd());

drop policy if exists "foto_cssd_baca" on storage.objects;
create policy "foto_cssd_baca" on storage.objects
  for select to authenticated
  using (bucket_id = 'foto-cssd' and public.is_cssd());

drop policy if exists "foto_cssd_hapus" on storage.objects;
create policy "foto_cssd_hapus" on storage.objects
  for delete to authenticated
  using (bucket_id = 'foto-cssd' and public.is_cssd());

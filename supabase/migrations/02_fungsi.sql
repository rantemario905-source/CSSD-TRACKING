-- ==========================================================================
-- 02 — FUNGSI & TRIGGER
-- Syarat: 01_tabel.sql sudah sukses (tabel & sequence harus ada).
-- ==========================================================================

-- --------------------------------------------------------------------------
-- Helper peran (SECURITY DEFINER agar tidak terjadi rekursi RLS pada akun)
-- --------------------------------------------------------------------------
create or replace function public.peran_saya()
returns text
language sql stable security definer
set search_path = public
as $$
  select role from public.akun where id = auth.uid();
$$;

create or replace function public.ruangan_saya()
returns bigint
language sql stable security definer
set search_path = public
as $$
  select ruangan_id from public.akun where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.akun
     where id = auth.uid() and role = 'admin'
  );
$$;

-- true untuk akun CSSD maupun admin (keduanya boleh mengelola alur CSSD)
create or replace function public.is_cssd()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.akun
     where id = auth.uid() and role in ('cssd', 'admin')
  );
$$;

-- --------------------------------------------------------------------------
-- Profil akun aktif (dipanggil frontend setelah login)
-- null bila akun belum terhubung ke ruangan aktif (kecuali admin).
-- --------------------------------------------------------------------------
create or replace function public.profil_saya()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id',           a.id,
    'role',         a.role,
    'nama',         coalesce(nullif(btrim(a.nama), ''), r.nama, 'Akun'),
    'ruangan_id',   a.ruangan_id,
    'ruangan_kode', r.kode,
    'ruangan_nama', r.nama
  )
  from public.akun a
  left join public.ruangan r on r.id = a.ruangan_id
  where a.id = auth.uid()
    and (a.role = 'admin' or (r.id is not null and r.aktif));
$$;

-- --------------------------------------------------------------------------
-- Trigger: akun Supabase Auth baru otomatis dipetakan ke ruangan.
-- Email lokal menentukan ruangan:
--   admin@...  -> role admin
--   cssd@...   -> role cssd, ruangan cssd
--   ugd@...    -> role unit, ruangan ugd
-- Role TIDAK diambil dari metadata pengguna (mencegah eskalasi hak).
-- --------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_lokal   text := lower(split_part(coalesce(new.email, ''), '@', 1));
  v_ruangan public.ruangan%rowtype;
begin
  if v_lokal = 'admin' then
    insert into public.akun (id, role, nama)
    values (new.id, 'admin', 'Admin IT')
    on conflict (id) do nothing;
    return new;
  end if;

  select * into v_ruangan
    from public.ruangan
   where kode = v_lokal and aktif
   limit 1;

  if found then
    insert into public.akun (id, ruangan_id, role, nama)
    values (
      new.id,
      v_ruangan.id,
      case when v_ruangan.jenis = 'cssd' then 'cssd' else 'unit' end,
      v_ruangan.nama
    )
    on conflict (id) do nothing;
  else
    -- Akun tidak dikenali: tetap dicatat tanpa ruangan → tidak bisa memakai aplikasi
    -- sampai Admin IT memperbaiki baris akun di SQL Editor.
    insert into public.akun (id, role, nama)
    values (new.id, 'unit', coalesce(nullif(v_lokal, ''), 'Akun'))
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- --------------------------------------------------------------------------
-- Pembuat kode otomatis
--   Paket/putaran : PKT-YYMMDD-#####
--   Batch         : B-YYMMDD-###
--   Downtime      : DT-YYMMDD-###
-- --------------------------------------------------------------------------
create or replace function public.buat_kode_putaran()
returns text
language sql volatile
set search_path = public
as $$
  select 'PKT-'
      || to_char(now() at time zone 'Asia/Makassar', 'YYMMDD')
      || '-'
      || lpad(nextval('public.putaran_nomor_seq')::text, 5, '0');
$$;

create or replace function public.buat_kode_batch()
returns text
language sql volatile
set search_path = public
as $$
  select 'B-'
      || to_char(now() at time zone 'Asia/Makassar', 'YYMMDD')
      || '-'
      || lpad(nextval('public.batch_nomor_seq')::text, 3, '0');
$$;

create or replace function public.buat_kode_downtime()
returns text
language sql volatile
set search_path = public
as $$
  select 'DT-'
      || to_char(now() at time zone 'Asia/Makassar', 'YYMMDD')
      || '-'
      || lpad(nextval('public.downtime_nomor_seq')::text, 3, '0');
$$;

-- --------------------------------------------------------------------------
-- Validasi checklist: semua item isi_set wajib ada dengan nilai boolean.
-- Dipakai di dalam RPC (internal, tidak perlu dieksekusi klien).
-- --------------------------------------------------------------------------
create or replace function public.validasi_checklist(p_set_id bigint, p_checklist jsonb)
returns void
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_item text;
begin
  if p_checklist is null or jsonb_typeof(p_checklist) <> 'object' then
    raise exception 'Checklist wajib diisi.';
  end if;

  for v_item in
    select nama_alat from public.isi_set where set_id = p_set_id
  loop
    if not (p_checklist ? v_item) then
      raise exception 'Checklist belum lengkap: % belum diperiksa.', v_item;
    end if;
    if jsonb_typeof(p_checklist -> v_item) <> 'boolean' then
      raise exception 'Nilai checklist % tidak valid.', v_item;
    end if;
  end loop;
end;
$$;

-- --------------------------------------------------------------------------
-- Hak eksekusi fungsi
-- --------------------------------------------------------------------------
revoke all on function public.peran_saya() from public, anon;
revoke all on function public.ruangan_saya() from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_cssd() from public, anon;
revoke all on function public.profil_saya() from public, anon;
revoke all on function public.buat_kode_putaran() from public, anon, authenticated;
revoke all on function public.buat_kode_batch() from public, anon, authenticated;
revoke all on function public.buat_kode_downtime() from public, anon, authenticated;
revoke all on function public.validasi_checklist(bigint, jsonb) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

grant execute on function public.peran_saya() to authenticated;
grant execute on function public.ruangan_saya() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_cssd() to authenticated;
grant execute on function public.profil_saya() to authenticated;

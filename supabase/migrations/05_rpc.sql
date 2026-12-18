-- ==========================================================================
-- 05 — RPC (SEMUA PENULISAN DATA)
-- Syarat: 01–04 sudah sukses.
-- Semua fungsi SECURITY DEFINER; klien hanya bisa memanggil lewat RPC.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. MULAI PUTARAN BARU (tahap received)
-- --------------------------------------------------------------------------
create or replace function public.mulai_putaran(
  p_set_id bigint,
  p_petugas_id bigint,
  p_checklist jsonb
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_akun     public.akun%rowtype;
  v_petugas  public.petugas%rowtype;
  v_set      public.set_alat%rowtype;
  v_putaran  public.putaran%rowtype;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found then
    raise exception 'Akun belum terdaftar. Hubungi Admin IT.';
  end if;

  if v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat menerima set baru.';
  end if;

  select * into v_petugas from public.petugas where id = p_petugas_id;
  if not found or not v_petugas.aktif then
    raise exception 'Petugas tidak ditemukan atau sudah nonaktif.';
  end if;
  if v_akun.role <> 'admin' and v_petugas.ruangan_id is distinct from v_akun.ruangan_id then
    raise exception 'Petugas tidak terdaftar pada ruangan akun ini.';
  end if;

  select * into v_set from public.set_alat where id = p_set_id;
  if not found or not v_set.aktif then
    raise exception 'Set alat tidak ditemukan atau sudah nonaktif.';
  end if;

  perform public.validasi_checklist(p_set_id, p_checklist);

  insert into public.putaran (kode, set_id, tahap_sekarang, dibuat_oleh)
  values (public.buat_kode_putaran(), p_set_id, 'received', v_uid)
  returning * into v_putaran;

  insert into public.catatan_tahap (putaran_id, tahap_kode, petugas_id, akun_id, meta)
  values (
    v_putaran.id, 'received', v_petugas.id, v_uid,
    jsonb_build_object('checklist', p_checklist)
  );

  return jsonb_build_object(
    'status', 'ok',
    'putaran_id', v_putaran.id,
    'kode', v_putaran.kode,
    'set_id', v_putaran.set_id,
    'tahap_sekarang', 'received',
    'pesan', 'Set diterima. Kode putaran ' || v_putaran.kode || '.'
  );
end;
$$;

-- --------------------------------------------------------------------------
-- 2. PROSES TAHAP BERIKUTNYA
--    - Transisi wajib berurutan (tidak boleh lompat tahap).
--    - Indikator gagal → tetap di tahap packaging (wajib kemas ulang).
--    - Foto temuan (opsional) dicatat ke tabel foto.
-- --------------------------------------------------------------------------
create or replace function public.proses_tahap(
  p_putaran_id bigint,
  p_tahap text,
  p_petugas_id bigint,
  p_checklist jsonb,
  p_kemasan text default null,
  p_batch_id bigint default null,
  p_indikator_lulus boolean default null,
  p_masa_berlaku_hari integer default 7,
  p_ruangan_id bigint default null,
  p_ada_temuan boolean default false,
  p_catatan text default null,
  p_foto_path text default null,
  p_nama_alat_rusak text default null
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid        uuid := auth.uid();
  v_akun       public.akun%rowtype;
  v_petugas    public.petugas%rowtype;
  v_putaran    public.putaran%rowtype;
  v_tahap      public.tahap%rowtype;
  v_berikut    public.tahap%rowtype;
  v_batch      public.batch%rowtype;
  v_ruangan    public.ruangan%rowtype;
  v_sekarang   timestamptz := now();
  v_berlaku    timestamptz;
  v_tahap_baru text;
  v_meta       jsonb := '{}'::jsonb;
  v_pesan      text;
  v_ulang      boolean := false;
  v_catatan    text := nullif(btrim(coalesce(p_catatan, '')), '');
begin
  -- Akun
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found then
    raise exception 'Akun belum terdaftar. Hubungi Admin IT.';
  end if;

  -- Tahap
  select * into v_tahap from public.tahap where kode = p_tahap;
  if not found then
    raise exception 'Tahap tidak dikenal.';
  end if;

  -- Petugas
  select * into v_petugas from public.petugas where id = p_petugas_id;
  if not found or not v_petugas.aktif then
    raise exception 'Petugas tidak ditemukan atau sudah nonaktif.';
  end if;
  if v_akun.role <> 'admin' and v_petugas.ruangan_id is distinct from v_akun.ruangan_id then
    raise exception 'Petugas tidak terdaftar pada ruangan akun ini.';
  end if;

  -- Putaran (dikunci agar dua petugas tidak memproses bersamaan)
  select * into v_putaran from public.putaran where id = p_putaran_id for update;
  if not found then
    raise exception 'Putaran tidak ditemukan.';
  end if;

  if not v_putaran.aktif then
    raise exception 'Putaran % sudah selesai (set telah dikembalikan ke CSSD).', v_putaran.kode;
  end if;

  -- Hak peran
  if p_tahap = 'received' then
    raise exception 'Gunakan menu Terima Set Baru untuk memulai putaran.';
  end if;

  if v_akun.role = 'unit' then
    if p_tahap not in ('opened', 'returned') then
      raise exception 'Hanya petugas CSSD yang dapat memproses tahap %.', v_tahap.nama;
    end if;
    if v_putaran.ruangan_id is distinct from v_akun.ruangan_id then
      raise exception 'Putaran ini bukan untuk ruangan Anda.';
    end if;
  elsif v_akun.role not in ('cssd', 'admin') then
    raise exception 'Peran akun tidak dikenali.';
  end if;

  -- Urutan tahap
  v_tahap_baru := v_putaran.tahap_sekarang;
  v_sekarang := now();

  if v_putaran.tahap_sekarang = 'packaging'
     and v_putaran.indikator_lulus is false
     and p_tahap = 'packaging' then
    -- Pengemasan ulang setelah indikator kimia gagal: diizinkan
    v_ulang := true;
  else
    if v_putaran.tahap_sekarang = 'packaging'
       and v_putaran.indikator_lulus is false
       and p_tahap = 'sterilized' then
      raise exception 'Indikator kimia sebelumnya gagal. Lakukan pengemasan ulang dengan indikator baru sebelum sterilisasi ulang.';
    end if;

    select * into v_berikut
      from public.tahap
     where urutan = (select urutan from public.tahap where kode = v_putaran.tahap_sekarang) + 1;

    if v_berikut.kode is null then
      raise exception 'Putaran % sudah berada di tahap terakhir.', v_putaran.kode;
    end if;

    if p_tahap <> v_berikut.kode then
      if p_tahap = v_putaran.tahap_sekarang then
        raise exception 'Tahap % sudah diproses untuk putaran %.', v_tahap.nama, v_putaran.kode;
      end if;
      raise exception 'Tahap tidak sesuai. Tahap berikutnya adalah % (%).', v_berikut.nama, v_berikut.kode;
    end if;
  end if;

  -- Checklist semua item isi_set
  perform public.validasi_checklist(v_putaran.set_id, p_checklist);

  v_meta := jsonb_build_object('checklist', p_checklist);
  if v_catatan is not null then
    v_meta := v_meta || jsonb_build_object('catatan', v_catatan);
  end if;

  -- Aksi per tahap
  if p_tahap = 'packaging' then
    if p_kemasan is null or p_kemasan not in ('kertas', 'pouch', 'container') then
      raise exception 'Kemasan wajib dipilih: kertas, pouch, atau container.';
    end if;

    update public.putaran
       set kemasan          = p_kemasan,
           tanggal_kemas    = v_sekarang,
           batch_id         = null,
           indikator_lulus  = null,
           tanggal_steril   = null,
           berlaku_sampai   = null,
           tahap_sekarang   = 'packaging',
           diperbarui_pada  = v_sekarang
     where id = v_putaran.id;

    v_meta := v_meta || jsonb_build_object('kemasan', p_kemasan, 'ulang', v_ulang);
    v_tahap_baru := 'packaging';
    v_pesan := case when v_ulang
      then 'Pengemasan ulang tercatat. Cetak ulang label QR, lalu sterilisasi ulang.'
      else 'Pengemasan tercatat. Cetak label QR dan lembar putaran.' end;

  elsif p_tahap = 'sterilized' then
    if p_batch_id is null then
      raise exception 'Batch sterilisasi wajib dipilih.';
    end if;
    select * into v_batch from public.batch where id = p_batch_id;
    if not found then
      raise exception 'Batch sterilisasi tidak ditemukan.';
    end if;
    if v_batch.status <> 'berjalan' then
      raise exception 'Batch % sudah ditutup. Pilih batch yang masih berjalan.', v_batch.kode;
    end if;
    if p_indikator_lulus is null then
      raise exception 'Hasil indikator kimia wajib diisi (lulus / gagal).';
    end if;

    if p_indikator_lulus then
      if p_masa_berlaku_hari is null or p_masa_berlaku_hari < 1 or p_masa_berlaku_hari > 365 then
        raise exception 'Masa berlaku harus antara 1 sampai 365 hari.';
      end if;

      v_berlaku := v_sekarang + make_interval(days => p_masa_berlaku_hari);

      update public.putaran
         set batch_id         = p_batch_id,
             indikator_lulus  = true,
             tanggal_steril   = v_sekarang,
             berlaku_sampai   = v_berlaku,
             tahap_sekarang   = 'sterilized',
             perlu_diperiksa  = false,
             catatan_periksa  = null,
             diperbarui_pada  = v_sekarang
       where id = v_putaran.id;

      v_meta := v_meta || jsonb_build_object(
        'batch_id', v_batch.id,
        'batch_kode', v_batch.kode,
        'mesin', v_batch.mesin,
        'indikator_lulus', true,
        'masa_berlaku_hari', p_masa_berlaku_hari,
        'berlaku_sampai', v_berlaku
      );
      v_tahap_baru := 'sterilized';
      v_pesan := 'Sterilisasi lulus (batch ' || v_batch.kode || '). Berlaku sampai '
                 || to_char(v_berlaku at time zone 'Asia/Makassar', 'DD-MM-YYYY') || '.';
    else
      -- Gagal: putaran tetap di tahap packaging untuk dikemas ulang.
      update public.putaran
         set batch_id         = p_batch_id,
             indikator_lulus  = false,
             tanggal_steril   = null,
             berlaku_sampai   = null,
             perlu_diperiksa  = true,
             catatan_periksa  = 'Indikator kimia gagal pada batch ' || v_batch.kode,
             diperbarui_pada  = v_sekarang
       where id = v_putaran.id;

      v_meta := v_meta || jsonb_build_object(
        'batch_id', v_batch.id,
        'batch_kode', v_batch.kode,
        'mesin', v_batch.mesin,
        'indikator_lulus', false,
        'gagal', true,
        'ulang', true
      );
      v_tahap_baru := 'packaging';
      v_pesan := 'Indikator kimia GAGAL (batch ' || v_batch.kode
                 || '). Lakukan pengemasan ulang dengan indikator baru, lalu sterilisasi ulang.';
    end if;

  elsif p_tahap = 'distributed' then
    if p_ruangan_id is null then
      raise exception 'Ruangan tujuan wajib dipilih.';
    end if;
    select * into v_ruangan from public.ruangan where id = p_ruangan_id;
    if not found or not v_ruangan.aktif then
      raise exception 'Ruangan tujuan tidak ditemukan atau tidak aktif.';
    end if;
    if v_ruangan.jenis <> 'unit' then
      raise exception 'Ruangan tujuan harus unit pelayanan.';
    end if;

    update public.putaran
       set ruangan_id      = p_ruangan_id,
           tahap_sekarang  = 'distributed',
           diperbarui_pada = v_sekarang
     where id = v_putaran.id;

    v_meta := v_meta || jsonb_build_object(
      'ruangan_id', v_ruangan.id,
      'ruangan_kode', v_ruangan.kode,
      'ruangan_nama', v_ruangan.nama
    );
    v_tahap_baru := 'distributed';
    v_pesan := 'Distribusi ke ' || v_ruangan.nama || ' tercatat.';

  elsif p_tahap = 'opened' then
    if v_putaran.ruangan_id is null then
      raise exception 'Putaran belum didistribusikan ke unit.';
    end if;

    if coalesce(p_ada_temuan, false) then
      if v_catatan is null then
        raise exception 'Catatan temuan wajib diisi bila ada temuan.';
      end if;
      update public.putaran
         set perlu_diperiksa = true,
             catatan_periksa = v_catatan,
             tahap_sekarang  = 'opened',
             diperbarui_pada = v_sekarang
       where id = v_putaran.id;
    else
      update public.putaran
         set tahap_sekarang  = 'opened',
             diperbarui_pada = v_sekarang
       where id = v_putaran.id;
    end if;

    v_meta := v_meta || jsonb_build_object('ada_temuan', coalesce(p_ada_temuan, false));
    v_tahap_baru := 'opened';
    v_pesan := case when coalesce(p_ada_temuan, false)
      then 'Pembukaan di unit tercatat dengan temuan. Laporkan ke kepala ruangan CSSD.'
      else 'Pembukaan di unit tercatat.' end;

  elsif p_tahap = 'returned' then
    if v_putaran.ruangan_id is null then
      raise exception 'Putaran belum didistribusikan ke unit.';
    end if;

    if coalesce(p_ada_temuan, false) then
      if v_catatan is null then
        raise exception 'Catatan temuan wajib diisi bila ada temuan.';
      end if;
      update public.putaran
         set perlu_diperiksa = true,
             catatan_periksa = v_catatan,
             tahap_sekarang  = 'returned',
             aktif           = false,
             diperbarui_pada = v_sekarang
       where id = v_putaran.id;
    else
      update public.putaran
         set tahap_sekarang  = 'returned',
             aktif           = false,
             diperbarui_pada = v_sekarang
       where id = v_putaran.id;
    end if;

    v_meta := v_meta || jsonb_build_object('ada_temuan', coalesce(p_ada_temuan, false));
    v_tahap_baru := 'returned';
    v_pesan := 'Pengembalian set ke CSSD tercatat. Siklus putaran selesai.';

  else
    -- sorting, washing, drying, stored
    update public.putaran
       set tahap_sekarang  = p_tahap,
           diperbarui_pada = v_sekarang
     where id = v_putaran.id;

    v_tahap_baru := p_tahap;
    v_pesan := 'Tahap ' || v_tahap.nama || ' tercatat.';
  end if;

  -- Foto temuan (opsional)
  if nullif(btrim(coalesce(p_foto_path, '')), '') is not null then
    if btrim(p_foto_path) not like ('putaran/' || v_putaran.id || '/%') then
      raise exception 'Path foto tidak valid.';
    end if;
    insert into public.foto (putaran_id, nama_alat, path, keterangan, diunggah_oleh)
    values (
      v_putaran.id,
      nullif(btrim(coalesce(p_nama_alat_rusak, '')), ''),
      btrim(p_foto_path),
      v_catatan,
      v_uid
    );
    v_meta := v_meta || jsonb_build_object('foto', btrim(p_foto_path));
  end if;

  -- Catatan tahap (append-only)
  insert into public.catatan_tahap (putaran_id, tahap_kode, petugas_id, akun_id, waktu, meta)
  values (v_putaran.id, p_tahap, v_petugas.id, v_uid, v_sekarang, v_meta);

  return jsonb_build_object(
    'status', 'ok',
    'putaran_id', v_putaran.id,
    'kode', v_putaran.kode,
    'tahap', v_tahap_baru,
    'gagal_indikator', (p_tahap = 'sterilized' and p_indikator_lulus is false),
    'pesan', v_pesan
  );
end;
$$;

-- --------------------------------------------------------------------------
-- 3. BATCH STERILISASI
-- --------------------------------------------------------------------------
create or replace function public.mulai_batch(
  p_petugas_id bigint,
  p_mesin text default 'Tuttnauer 3870EA',
  p_muatan text default '',
  p_suhu numeric default 134.0,
  p_tekanan numeric default 2.1,
  p_durasi_menit integer default 18
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_akun    public.akun%rowtype;
  v_petugas public.petugas%rowtype;
  v_batch   public.batch%rowtype;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found or v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat memulai batch sterilisasi.';
  end if;

  select * into v_petugas from public.petugas where id = p_petugas_id;
  if not found or not v_petugas.aktif then
    raise exception 'Petugas tidak ditemukan atau sudah nonaktif.';
  end if;
  if v_akun.role <> 'admin' and v_petugas.ruangan_id is distinct from v_akun.ruangan_id then
    raise exception 'Petugas tidak terdaftar pada ruangan akun ini.';
  end if;

  if nullif(btrim(coalesce(p_mesin, '')), '') is null then
    raise exception 'Nama mesin wajib diisi.';
  end if;
  if p_suhu is null or p_suhu <= 0 or p_suhu > 200 then
    raise exception 'Suhu tidak valid (harus 1–200 °C).';
  end if;
  if p_tekanan is null or p_tekanan < 0 or p_tekanan > 10 then
    raise exception 'Tekanan tidak valid (harus 0–10 bar).';
  end if;
  if p_durasi_menit is null or p_durasi_menit <= 0 or p_durasi_menit > 600 then
    raise exception 'Durasi tidak valid (harus 1–600 menit).';
  end if;

  if exists (select 1 from public.batch where status = 'berjalan') then
    raise exception 'Masih ada batch yang berjalan. Tutup batch tersebut sebelum memulai batch baru.';
  end if;

  insert into public.batch (kode, mesin, muatan, suhu, tekanan, durasi_menit, status, petugas_id, dibuat_oleh)
  values (
    public.buat_kode_batch(),
    btrim(p_mesin),
    btrim(coalesce(p_muatan, '')),
    p_suhu,
    p_tekanan,
    p_durasi_menit,
    'berjalan',
    v_petugas.id,
    v_uid
  )
  returning * into v_batch;

  return jsonb_build_object(
    'status', 'ok',
    'batch_id', v_batch.id,
    'kode', v_batch.kode,
    'pesan', 'Batch ' || v_batch.kode || ' dimulai.'
  );
end;
$$;

create or replace function public.selesai_batch(p_batch_id bigint)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_akun  public.akun%rowtype;
  v_batch public.batch%rowtype;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found or v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat menutup batch sterilisasi.';
  end if;

  select * into v_batch from public.batch where id = p_batch_id for update;
  if not found then
    raise exception 'Batch tidak ditemukan.';
  end if;
  if v_batch.status <> 'berjalan' then
    raise exception 'Batch % sudah ditutup.', v_batch.kode;
  end if;

  update public.batch
     set status = 'selesai',
         selesai_pada = now()
   where id = v_batch.id;

  return jsonb_build_object(
    'status', 'ok',
    'batch_id', v_batch.id,
    'kode', v_batch.kode,
    'pesan', 'Batch ' || v_batch.kode || ' ditutup.'
  );
end;
$$;

-- --------------------------------------------------------------------------
-- 4. DOWNTIME
-- --------------------------------------------------------------------------
create or replace function public.mulai_downtime(
  p_petugas_id bigint,
  p_penyebab text,
  p_catatan text default null
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_akun    public.akun%rowtype;
  v_petugas public.petugas%rowtype;
  v_dt      public.downtime%rowtype;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found or v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat mencatat downtime.';
  end if;

  select * into v_petugas from public.petugas where id = p_petugas_id;
  if not found or not v_petugas.aktif then
    raise exception 'Petugas tidak ditemukan atau sudah nonaktif.';
  end if;
  if v_akun.role <> 'admin' and v_petugas.ruangan_id is distinct from v_akun.ruangan_id then
    raise exception 'Petugas tidak terdaftar pada ruangan akun ini.';
  end if;

  if p_penyebab is null or p_penyebab not in ('mesin_error', 'listrik', 'air', 'lain') then
    raise exception 'Penyebab downtime tidak valid.';
  end if;

  if exists (select 1 from public.downtime where selesai is null) then
    raise exception 'Masih ada downtime yang belum selesai. Selesaikan downtime tersebut terlebih dahulu.';
  end if;

  insert into public.downtime (kode, penyebab, catatan, petugas_id, dibuat_oleh)
  values (
    public.buat_kode_downtime(),
    p_penyebab,
    nullif(btrim(coalesce(p_catatan, '')), ''),
    v_petugas.id,
    v_uid
  )
  returning * into v_dt;

  return jsonb_build_object(
    'status', 'ok',
    'downtime_id', v_dt.id,
    'kode', v_dt.kode,
    'pesan', 'Downtime ' || v_dt.kode || ' dicatat.'
  );
end;
$$;

create or replace function public.selesaikan_downtime(p_downtime_id bigint)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_akun public.akun%rowtype;
  v_dt   public.downtime%rowtype;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found or v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat menyelesaikan downtime.';
  end if;

  select * into v_dt from public.downtime where id = p_downtime_id for update;
  if not found then
    raise exception 'Downtime tidak ditemukan.';
  end if;
  if v_dt.selesai is not null then
    raise exception 'Downtime % sudah diselesaikan.', v_dt.kode;
  end if;

  update public.downtime
     set selesai = now()
   where id = v_dt.id;

  return jsonb_build_object(
    'status', 'ok',
    'downtime_id', v_dt.id,
    'kode', v_dt.kode,
    'pesan', 'Downtime ' || v_dt.kode || ' diselesaikan.'
  );
end;
$$;

-- --------------------------------------------------------------------------
-- 5. SELESAIKAN PEMERIKSAAN TEMUAN (cssd/admin)
-- --------------------------------------------------------------------------
create or replace function public.selesaikan_pemeriksaan(
  p_putaran_id bigint,
  p_petugas_id bigint,
  p_catatan text default null
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_akun    public.akun%rowtype;
  v_petugas public.petugas%rowtype;
  v_putaran public.putaran%rowtype;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found or v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat menyelesaikan pemeriksaan temuan.';
  end if;

  select * into v_petugas from public.petugas where id = p_petugas_id;
  if not found or not v_petugas.aktif then
    raise exception 'Petugas tidak ditemukan atau sudah nonaktif.';
  end if;
  if v_akun.role <> 'admin' and v_petugas.ruangan_id is distinct from v_akun.ruangan_id then
    raise exception 'Petugas tidak terdaftar pada ruangan akun ini.';
  end if;

  select * into v_putaran from public.putaran where id = p_putaran_id for update;
  if not found then
    raise exception 'Putaran tidak ditemukan.';
  end if;
  if not v_putaran.perlu_diperiksa then
    raise exception 'Putaran % tidak sedang ditandai perlu diperiksa.', v_putaran.kode;
  end if;

  update public.putaran
     set perlu_diperiksa = false,
         catatan_periksa = coalesce(nullif(btrim(coalesce(p_catatan, '')), ''), catatan_periksa),
         diperiksa_pada  = now(),
         diperbarui_pada = now()
   where id = v_putaran.id;

  return jsonb_build_object(
    'status', 'ok',
    'putaran_id', v_putaran.id,
    'pesan', 'Pemeriksaan temuan untuk ' || v_putaran.kode || ' ditandai selesai.'
  );
end;
$$;

-- --------------------------------------------------------------------------
-- 6. MASTER PETUGAS (dikelola kepala ruangan CSSD / admin)
-- --------------------------------------------------------------------------
create or replace function public.simpan_petugas(
  p_id bigint,
  p_ruangan_id bigint,
  p_nama text,
  p_nik text default null,
  p_aktif boolean default true
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_akun    public.akun%rowtype;
  v_lama    public.petugas%rowtype;
  v_id      bigint;
  v_nama    text := btrim(coalesce(p_nama, ''));
  v_nik     text := nullif(btrim(coalesce(p_nik, '')), '');
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found or v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat mengelola daftar petugas.';
  end if;

  if v_nama = '' then
    raise exception 'Nama petugas wajib diisi.';
  end if;
  if p_ruangan_id is null then
    raise exception 'Ruangan wajib dipilih.';
  end if;

  if v_akun.role = 'cssd' and p_ruangan_id is distinct from v_akun.ruangan_id then
    raise exception 'Anda hanya dapat mengelola petugas ruangan sendiri.';
  end if;

  if not exists (select 1 from public.ruangan where id = p_ruangan_id) then
    raise exception 'Ruangan tidak ditemukan.';
  end if;

  if p_id is not null then
    select * into v_lama from public.petugas where id = p_id;
    if not found then
      raise exception 'Petugas tidak ditemukan.';
    end if;
    if v_akun.role = 'cssd' and v_lama.ruangan_id is distinct from v_akun.ruangan_id then
      raise exception 'Anda hanya dapat mengelola petugas ruangan sendiri.';
    end if;
  end if;

  begin
    if p_id is null then
      insert into public.petugas (ruangan_id, nama, nik, aktif)
      values (p_ruangan_id, v_nama, v_nik, coalesce(p_aktif, true))
      returning id into v_id;
    else
      update public.petugas
         set ruangan_id = p_ruangan_id,
             nama = v_nama,
             nik = v_nik,
             aktif = coalesce(p_aktif, true)
       where id = p_id
       returning id into v_id;
    end if;
  exception when unique_violation then
    raise exception 'Nama petugas "%" sudah terdaftar di ruangan tersebut.', v_nama;
  end;

  return jsonb_build_object(
    'status', 'ok',
    'petugas_id', v_id,
    'pesan', 'Data petugas disimpan.'
  );
end;
$$;

-- --------------------------------------------------------------------------
-- 7. MASTER SET ALAT & ISI SET
-- --------------------------------------------------------------------------
create or replace function public.simpan_set_alat(
  p_id bigint,
  p_kode text,
  p_nama text,
  p_aktif boolean default true
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_akun public.akun%rowtype;
  v_id   bigint;
  v_kode text := btrim(coalesce(p_kode, ''));
  v_nama text := btrim(coalesce(p_nama, ''));
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found or v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat mengelola set alat.';
  end if;

  if v_kode = '' then
    raise exception 'Kode set wajib diisi.';
  end if;
  if v_nama = '' then
    raise exception 'Nama set wajib diisi.';
  end if;
  if length(v_kode) > 40 then
    raise exception 'Kode set maksimal 40 karakter.';
  end if;
  if length(v_nama) > 120 then
    raise exception 'Nama set maksimal 120 karakter.';
  end if;

  if p_id is not null and not exists (select 1 from public.set_alat where id = p_id) then
    raise exception 'Set alat tidak ditemukan.';
  end if;

  begin
    if p_id is null then
      insert into public.set_alat (kode, nama, aktif)
      values (v_kode, v_nama, coalesce(p_aktif, true))
      returning id into v_id;
    else
      update public.set_alat
         set kode = v_kode,
             nama = v_nama,
             aktif = coalesce(p_aktif, true)
       where id = p_id
       returning id into v_id;
    end if;
  exception when unique_violation then
    raise exception 'Kode set "%" sudah dipakai.', v_kode;
  end;

  return jsonb_build_object(
    'status', 'ok',
    'set_id', v_id,
    'pesan', 'Data set alat disimpan.'
  );
end;
$$;

create or replace function public.simpan_isi_set(
  p_id bigint,
  p_set_id bigint,
  p_nama_alat text,
  p_jumlah integer
) returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_akun  public.akun%rowtype;
  v_id    bigint;
  v_nama  text := btrim(coalesce(p_nama_alat, ''));
  v_jml   integer := coalesce(p_jumlah, 1);
  v_urutan integer;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found or v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat mengelola isi set alat.';
  end if;

  if not exists (select 1 from public.set_alat where id = p_set_id) then
    raise exception 'Set alat tidak ditemukan.';
  end if;
  if v_nama = '' then
    raise exception 'Nama alat wajib diisi.';
  end if;
  if v_jml < 1 or v_jml > 1000 then
    raise exception 'Jumlah alat harus antara 1 sampai 1000.';
  end if;

  if p_id is not null then
    if not exists (select 1 from public.isi_set where id = p_id and set_id = p_set_id) then
      raise exception 'Item isi set tidak ditemukan.';
    end if;
  end if;

  begin
    if p_id is null then
      select coalesce(max(urutan), 0) + 1 into v_urutan
        from public.isi_set where set_id = p_set_id;

      insert into public.isi_set (set_id, nama_alat, jumlah, urutan)
      values (p_set_id, v_nama, v_jml, v_urutan)
      returning id into v_id;
    else
      update public.isi_set
         set nama_alat = v_nama,
             jumlah = v_jml
       where id = p_id
       returning id into v_id;
    end if;
  exception when unique_violation then
    raise exception 'Alat "%" sudah ada di set ini.', v_nama;
  end;

  return jsonb_build_object(
    'status', 'ok',
    'isi_id', v_id,
    'pesan', 'Isi set disimpan.'
  );
end;
$$;

create or replace function public.hapus_isi_set(p_id bigint)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid  uuid := auth.uid();
  v_akun public.akun%rowtype;
begin
  if v_uid is null then
    raise exception 'Sesi tidak valid. Silakan login kembali.';
  end if;

  select * into v_akun from public.akun where id = v_uid;
  if not found or v_akun.role not in ('cssd', 'admin') then
    raise exception 'Hanya petugas CSSD yang dapat menghapus isi set alat.';
  end if;

  delete from public.isi_set where id = p_id;
  if not found then
    raise exception 'Item isi set tidak ditemukan.';
  end if;

  return jsonb_build_object('status', 'ok', 'pesan', 'Item isi set dihapus.');
end;
$$;

-- --------------------------------------------------------------------------
-- HAK EKSEKUSI RPC: hanya untuk pengguna yang sudah login
-- --------------------------------------------------------------------------
revoke all on function public.mulai_putaran(bigint, bigint, jsonb) from public, anon;
revoke all on function public.proses_tahap(bigint, text, bigint, jsonb, text, bigint, boolean, integer, bigint, boolean, text, text, text) from public, anon;
revoke all on function public.mulai_batch(bigint, text, text, numeric, numeric, integer) from public, anon;
revoke all on function public.selesai_batch(bigint) from public, anon;
revoke all on function public.mulai_downtime(bigint, text, text) from public, anon;
revoke all on function public.selesaikan_downtime(bigint) from public, anon;
revoke all on function public.selesaikan_pemeriksaan(bigint, bigint, text) from public, anon;
revoke all on function public.simpan_petugas(bigint, bigint, text, text, boolean) from public, anon;
revoke all on function public.simpan_set_alat(bigint, text, text, boolean) from public, anon;
revoke all on function public.simpan_isi_set(bigint, bigint, text, integer) from public, anon;
revoke all on function public.hapus_isi_set(bigint) from public, anon;

grant execute on function public.mulai_putaran(bigint, bigint, jsonb) to authenticated;
grant execute on function public.proses_tahap(bigint, text, bigint, jsonb, text, bigint, boolean, integer, bigint, boolean, text, text, text) to authenticated;
grant execute on function public.mulai_batch(bigint, text, text, numeric, numeric, integer) to authenticated;
grant execute on function public.selesai_batch(bigint) to authenticated;
grant execute on function public.mulai_downtime(bigint, text, text) to authenticated;
grant execute on function public.selesaikan_downtime(bigint) to authenticated;
grant execute on function public.selesaikan_pemeriksaan(bigint, bigint, text) to authenticated;
grant execute on function public.simpan_petugas(bigint, bigint, text, text, boolean) to authenticated;
grant execute on function public.simpan_set_alat(bigint, text, text, boolean) to authenticated;
grant execute on function public.simpan_isi_set(bigint, bigint, text, integer) to authenticated;
grant execute on function public.hapus_isi_set(bigint) to authenticated;

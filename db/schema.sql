-- Skema CSSD tracing. Dijalankan sekali saat container pertama kali dibuat.
-- Semua waktu memakai timestamptz (simpan UTC, format di UI) agar tidak geser 7 jam.

-- Daftar tahap. 'domain' dipakai supaya packs.current_stage dan events.stage
-- tidak bisa berbeda daftar tanpa sengaja.
create domain stage_code as text check (value in (
  'received',   -- terima kotor
  'washing',    -- cuci & disinfeksi
  'drying',     -- kering
  'inspection', -- inspeksi & rakit
  'packaging',  -- kemas + label
  'sterilized', -- selesai sterilisasi (mesin)
  'released',   -- rilis supervisor (indikator lulus)
  'stored',     -- simpan di rak
  'distributed',-- serah terima ke ruangan
  'opened',     -- dibuka di ruangan
  'returned'    -- kembali kotor ke CSSD
));

create table rooms (
  id     bigint generated always as identity primary key,
  code   text not null unique,
  name   text not null,
  active boolean not null default true
);

create table profiles (
  id            bigint generated always as identity primary key,
  username      text not null unique,
  name          text not null,
  password_hash text not null,
  role          text not null check (role in ('admin', 'cssd', 'supervisor', 'nurse')),
  room_id       bigint references rooms(id),
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table trays (
  id           bigint generated always as identity primary key,
  code         text not null unique,   -- isi barcode/QR tetap pada aset
  name         text not null,
  set_contents text,                   -- daftar alat dalam set, teks bebas
  active       boolean not null default true
);

create table batches (
  id           bigint generated always as identity primary key,
  code         text not null unique,
  machine      text not null,
  method       text not null check (method in ('steam', 'plasma', 'eo', 'dry_heat')),
  duration_min int,
  temp_c       numeric(5, 1),
  pressure_bar numeric(4, 2),
  bi_result    text check (bi_result in ('pass', 'fail')),
  released_by  bigint references profiles(id),
  released_at  timestamptz,
  created_at   timestamptz not null default now()
);

-- Satu pack = satu episode sterilisasi (satu label). Tray dipakai berulang.
create table packs (
  id            bigint generated always as identity primary key,
  code          text not null unique,     -- isi QR pada label
  tray_id       bigint not null references trays(id),
  batch_id      bigint references batches(id),
  packaging     text not null check (packaging in ('paper', 'pouch', 'container')),
  packed_at     timestamptz not null default now(),
  sterilized_at timestamptz,
  expires_at    timestamptz,
  current_stage stage_code not null default 'received',
  created_at    timestamptz not null default now()
);

-- Append-only: tidak pernah di-update atau dihapus. Ini audit trail.
create table events (
  id         bigint generated always as identity primary key,
  pack_id    bigint not null references packs(id),
  stage      stage_code not null,
  actor_id   bigint references profiles(id),
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index events_pack_idx    on events (pack_id, created_at);
create index packs_stage_idx    on packs (current_stage);
create index packs_expires_idx  on packs (expires_at);
create index packs_batch_idx    on packs (batch_id);

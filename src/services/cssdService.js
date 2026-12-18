/**
 * ==========================================================================
 * Service CSSD — semua akses data Supabase (baca langsung, tulis lewat RPC)
 * ==========================================================================
 */
import { supabase } from '../utils/supabaseClient.js'
import { kompresGambar } from '../utils/gambar.js'

function pastikanKlien() {
  if (!supabase) throw new Error('Konfigurasi Supabase belum lengkap. Hubungi Admin IT.')
  return supabase
}

async function panggilRpc(nama, params) {
  const klien = pastikanKlien()
  const { data, error } = await klien.rpc(nama, params)
  if (error) throw error
  return data
}

export const KOLOM_PUTARAN = `
  id, kode, set_id, batch_id, ruangan_id, kemasan, indikator_lulus,
  tanggal_kemas, tanggal_steril, berlaku_sampai, tahap_sekarang,
  perlu_diperiksa, catatan_periksa, diperiksa_pada, aktif,
  dibuat_pada, diperbarui_pada,
  set_alat (nama, kode),
  batch (kode, mesin, suhu, tekanan, durasi_menit, tanggal),
  ruangan (nama, kode)
`

// --------------------------------------------------------------------------
// Pembacaan data
// --------------------------------------------------------------------------

/** Putaran aktif + putaran yang masih perlu diperiksa (termasuk yang sudah kembali). */
export async function ambilPutaranPapan() {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('putaran')
    .select(KOLOM_PUTARAN)
    .or('aktif.eq.true,perlu_diperiksa.eq.true')
    .order('diperbarui_pada', { ascending: false })
    .limit(300)
  if (error) throw error
  return data || []
}

export async function cariPutaran(kode) {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('putaran')
    .select(KOLOM_PUTARAN)
    .eq('kode', kode)
    .maybeSingle()
  if (error) throw error
  return data || null
}

export async function ambilPutaranById(id) {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('putaran')
    .select(KOLOM_PUTARAN)
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data || null
}

export async function ambilRiwayatPutaran(putaranId) {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('catatan_tahap')
    .select('id, tahap_kode, waktu, meta, petugas (nama), tahap (nama)')
    .eq('putaran_id', putaranId)
    .order('id', { ascending: false })
  if (error) throw error
  return data || []
}

export async function ambilFotoPutaran(putaranId) {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('foto')
    .select('id, nama_alat, path, keterangan, dibuat_pada')
    .eq('putaran_id', putaranId)
    .order('id', { ascending: true })
  if (error) throw error
  return data || []
}

export async function ambilUrlFoto(path) {
  const klien = pastikanKlien()
  const { data, error } = await klien.storage.from('foto-cssd').createSignedUrl(path, 60)
  if (error) throw error
  return data?.signedUrl || ''
}

export async function ambilRuangan() {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('ruangan')
    .select('id, kode, nama, jenis, aktif')
    .order('id', { ascending: true })
  if (error) throw error
  return data || []
}

export async function ambilSetAktif() {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('set_alat')
    .select('id, kode, nama, aktif, isi_set (id, nama_alat, jumlah, urutan)')
    .eq('aktif', true)
    .order('nama', { ascending: true })
  if (error) throw error
  return (data || []).map((set) => ({
    ...set,
    isi_set: [...(set.isi_set || [])].sort(
      (a, b) => (a.urutan ?? 0) - (b.urutan ?? 0) || a.nama_alat.localeCompare(b.nama_alat),
    ),
  }))
}

export async function ambilIsiSet(setId) {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('isi_set')
    .select('id, nama_alat, jumlah, urutan')
    .eq('set_id', setId)
    .order('urutan', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw error
  return data || []
}

export async function ambilSemuaSet() {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('set_alat')
    .select('id, kode, nama, aktif, dibuat_pada, isi_set (id, nama_alat, jumlah, urutan)')
    .order('nama', { ascending: true })
  if (error) throw error
  return (data || []).map((set) => ({
    ...set,
    isi_set: [...(set.isi_set || [])].sort(
      (a, b) => (a.urutan ?? 0) - (b.urutan ?? 0) || a.nama_alat.localeCompare(b.nama_alat),
    ),
  }))
}

export async function ambilBatch() {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('batch')
    .select(
      'id, kode, mesin, muatan, suhu, tekanan, durasi_menit, tanggal, status, dibuat_pada, selesai_pada, petugas (nama), putaran (id, indikator_lulus, aktif, tahap_sekarang)',
    )
    .order('dibuat_pada', { ascending: false })
    .limit(60)
  if (error) throw error
  return data || []
}

export async function ambilBatchBerjalan() {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('batch')
    .select('id, kode, mesin, muatan, suhu, tekanan, durasi_menit, tanggal, status')
    .eq('status', 'berjalan')
    .order('dibuat_pada', { ascending: false })
  if (error) throw error
  return data || []
}

export async function ambilDowntime() {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('downtime')
    .select('id, kode, mulai, selesai, penyebab, catatan, petugas (nama)')
    .order('mulai', { ascending: false })
    .limit(100)
  if (error) throw error
  return data || []
}

export async function ambilPetugas() {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('petugas')
    .select('id, nama, nik, ruangan_id, aktif, ruangan (nama, kode)')
    .order('aktif', { ascending: false })
    .order('nama', { ascending: true })
  if (error) throw error
  return data || []
}

// --------------------------------------------------------------------------
// Data laporan
// --------------------------------------------------------------------------

export async function ambilEventPeriode(mulaiIso, selesaiIso) {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('catatan_tahap')
    .select(
      'id, putaran_id, tahap_kode, waktu, meta, petugas (nama), putaran (kode, set_alat (nama), ruangan (nama))',
    )
    .gte('waktu', mulaiIso)
    .lt('waktu', selesaiIso)
    .order('waktu', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw error
  return data || []
}

export async function ambilBatchPeriode(mulaiIso, selesaiIso) {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('batch')
    .select('id, kode, mesin, suhu, tekanan, durasi_menit, tanggal, status, dibuat_pada, selesai_pada, petugas (nama), putaran (id, indikator_lulus)')
    .gte('dibuat_pada', mulaiIso)
    .lt('dibuat_pada', selesaiIso)
    .order('dibuat_pada', { ascending: true })
  if (error) throw error
  return data || []
}

export async function ambilDowntimePeriode(mulaiIso, selesaiIso) {
  const klien = pastikanKlien()
  const { data, error } = await klien
    .from('downtime')
    .select('id, kode, mulai, selesai, penyebab, catatan, petugas (nama)')
    .gte('mulai', mulaiIso)
    .lt('mulai', selesaiIso)
    .order('mulai', { ascending: true })
  if (error) throw error
  return data || []
}

// --------------------------------------------------------------------------
// Penulisan data (RPC)
// --------------------------------------------------------------------------

export function mulaiPutaran({ set_id, petugas_id, checklist }) {
  return panggilRpc('mulai_putaran', {
    p_set_id: set_id,
    p_petugas_id: petugas_id,
    p_checklist: checklist,
  })
}

export function prosesTahap({
  putaran_id,
  tahap,
  petugas_id,
  checklist,
  kemasan = null,
  batch_id = null,
  indikator_lulus = null,
  masa_berlaku_hari = 7,
  ruangan_id = null,
  ada_temuan = false,
  catatan = null,
  foto_path = null,
  nama_alat_rusak = null,
}) {
  return panggilRpc('proses_tahap', {
    p_putaran_id: putaran_id,
    p_tahap: tahap,
    p_petugas_id: petugas_id,
    p_checklist: checklist,
    p_kemasan: kemasan,
    p_batch_id: batch_id,
    p_indikator_lulus: indikator_lulus,
    p_masa_berlaku_hari: masa_berlaku_hari,
    p_ruangan_id: ruangan_id,
    p_ada_temuan: ada_temuan,
    p_catatan: catatan,
    p_foto_path: foto_path,
    p_nama_alat_rusak: nama_alat_rusak,
  })
}

export function mulaiBatch({ petugas_id, mesin, muatan, suhu, tekanan, durasi_menit }) {
  return panggilRpc('mulai_batch', {
    p_petugas_id: petugas_id,
    p_mesin: mesin,
    p_muatan: muatan,
    p_suhu: Number(suhu),
    p_tekanan: Number(tekanan),
    p_durasi_menit: Number(durasi_menit),
  })
}

export function selesaiBatch(batch_id) {
  return panggilRpc('selesai_batch', { p_batch_id: batch_id })
}

export function mulaiDowntime({ petugas_id, penyebab, catatan }) {
  return panggilRpc('mulai_downtime', {
    p_petugas_id: petugas_id,
    p_penyebab: penyebab,
    p_catatan: catatan,
  })
}

export function selesaikanDowntime(downtime_id) {
  return panggilRpc('selesaikan_downtime', { p_downtime_id: downtime_id })
}

export function selesaikanPemeriksaan({ putaran_id, petugas_id, catatan }) {
  return panggilRpc('selesaikan_pemeriksaan', {
    p_putaran_id: putaran_id,
    p_petugas_id: petugas_id,
    p_catatan: catatan,
  })
}

export function simpanPetugas({ id = null, ruangan_id, nama, nik = null, aktif = true }) {
  return panggilRpc('simpan_petugas', {
    p_id: id,
    p_ruangan_id: ruangan_id,
    p_nama: nama,
    p_nik: nik,
    p_aktif: aktif,
  })
}

export function simpanSetAlat({ id = null, kode, nama, aktif = true }) {
  return panggilRpc('simpan_set_alat', {
    p_id: id,
    p_kode: kode,
    p_nama: nama,
    p_aktif: aktif,
  })
}

export function simpanIsiSet({ id = null, set_id, nama_alat, jumlah = 1 }) {
  return panggilRpc('simpan_isi_set', {
    p_id: id,
    p_set_id: set_id,
    p_nama_alat: nama_alat,
    p_jumlah: jumlah,
  })
}

export function hapusIsiSet(id) {
  return panggilRpc('hapus_isi_set', { p_id: id })
}

// --------------------------------------------------------------------------
// Storage foto temuan
// --------------------------------------------------------------------------

/**
 * Kompres & unggah foto temuan ke bucket privat foto-cssd.
 * @returns {Promise<string>} path objek di Storage (mis. putaran/12/uuid.jpg)
 */
export async function unggahFotoTemuan(putaranId, file) {
  const klien = pastikanKlien()
  if (!putaranId) throw new Error('Pilih putaran terlebih dahulu sebelum mengunggah foto.')
  const blob = await kompresGambar(file)
  const acak =
    globalThis.crypto?.randomUUID?.() ||
    `foto-${Date.now()}-${Math.random().toString(16).slice(2)}`
  const path = `putaran/${putaranId}/${acak}.jpg`
  const { error } = await klien.storage.from('foto-cssd').upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  })
  if (error) throw error
  return path
}

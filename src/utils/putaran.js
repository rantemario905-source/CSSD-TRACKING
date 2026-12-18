/**
 * ==========================================================================
 * Aturan tampilan putaran — fungsi murni agar bisa diuji tanpa React.
 * ==========================================================================
 */
import { tahapBerikutnya, tahapDariKode, labelKemasan } from './tahap.js'

/**
 * Tahap yang boleh diproses berikutnya untuk sebuah putaran.
 * - Putaran nonaktif / sudah dikembalikan → null.
 * - Indikator kimia gagal saat sterilisasi → wajib kemas ulang (tahap 'packaging').
 */
export function tahapBerikutPutaran(pack) {
  if (!pack || !pack.aktif) return null
  if (pack.tahap_sekarang === 'packaging' && pack.indikator_lulus === false) {
    return tahapDariKode('packaging')
  }
  return tahapBerikutnya(pack.tahap_sekarang)
}

/** true bila tanggal berlaku sudah lewat. */
export function sudahKedaluwarsa(pack, sekarang = new Date()) {
  if (!pack?.berlaku_sampai) return false
  const akhir = new Date(pack.berlaku_sampai)
  if (Number.isNaN(akhir.getTime())) return false
  return akhir.getTime() < new Date(sekarang).getTime()
}

/** Apakah putaran masih dianggap aktif (belum dikembalikan ke CSSD). */
export function putaranAktif(pack) {
  return Boolean(pack?.aktif)
}

/** Ringkasan isi meta catatan tahap untuk ditampilkan di riwayat & lembar cetak. */
export function ringkasMeta(meta) {
  if (!meta || typeof meta !== 'object') return []
  const bagian = []
  if (meta.kemasan) bagian.push(`Kemasan: ${labelKemasan(meta.kemasan)}`)
  if (meta.batch_kode) bagian.push(`Batch: ${meta.batch_kode}`)
  if (typeof meta.indikator_lulus === 'boolean') {
    bagian.push(meta.indikator_lulus ? 'Indikator: lulus' : 'Indikator: gagal')
  }
  if (meta.ruangan_nama) bagian.push(`Tujuan: ${meta.ruangan_nama}`)
  if (meta.ada_temuan) bagian.push('Ada temuan')
  if (meta.ulang) bagian.push('Kemas ulang')
  return bagian
}

/** Daftar tanggal lokal (YYYY-MM-DD) dari rentang [mulai, selesai). */
export function daftarTanggalPeriode(mulai, selesai) {
  const hasil = []
  const d = new Date(mulai.getFullYear(), mulai.getMonth(), mulai.getDate())
  const akhir = new Date(selesai.getFullYear(), selesai.getMonth(), selesai.getDate())
  let pengaman = 0
  while (d < akhir && pengaman < 400) {
    const tahun = d.getFullYear()
    const bulan = String(d.getMonth() + 1).padStart(2, '0')
    const hari = String(d.getDate()).padStart(2, '0')
    hasil.push(`${tahun}-${bulan}-${hari}`)
    d.setDate(d.getDate() + 1)
    pengaman += 1
  }
  return hasil
}

/** Tanggal lokal YYYY-MM-DD dari sebuah timestamp. */
export function tanggalLokalDari(nilai) {
  const d = nilai instanceof Date ? nilai : new Date(nilai)
  if (Number.isNaN(d.getTime())) return ''
  const tahun = d.getFullYear()
  const bulan = String(d.getMonth() + 1).padStart(2, '0')
  const hari = String(d.getDate()).padStart(2, '0')
  return `${tahun}-${bulan}-${hari}`
}

/**
 * ==========================================================================
 * Daftar tahap statis (cermin dari tabel public.tahap di database)
 * Dipakai untuk label, urutan, dan aturan tampilan yang tidak perlu query.
 * ==========================================================================
 */

export const DAFTAR_TAHAP = [
  { kode: 'received', nama: 'Penerimaan', namaPanjang: 'Penerimaan Set Kotor', urutan: 1, aktor: 'cssd' },
  { kode: 'sorting', nama: 'Sortir', namaPanjang: 'Sortir & Pemeriksaan', urutan: 2, aktor: 'cssd' },
  { kode: 'washing', nama: 'Pencucian', namaPanjang: 'Pencucian & Disinfeksi', urutan: 3, aktor: 'cssd' },
  { kode: 'drying', nama: 'Pengeringan', namaPanjang: 'Pengeringan', urutan: 4, aktor: 'cssd' },
  { kode: 'packaging', nama: 'Pengemasan', namaPanjang: 'Pengemasan & Pelabelan', urutan: 5, aktor: 'cssd' },
  { kode: 'sterilized', nama: 'Sterilisasi', namaPanjang: 'Sterilisasi', urutan: 6, aktor: 'cssd' },
  { kode: 'stored', nama: 'Penyimpanan', namaPanjang: 'Penyimpanan', urutan: 7, aktor: 'cssd' },
  { kode: 'distributed', nama: 'Distribusi', namaPanjang: 'Distribusi ke Unit', urutan: 8, aktor: 'cssd' },
  { kode: 'opened', nama: 'Dibuka di Unit', namaPanjang: 'Dibuka di Unit', urutan: 9, aktor: 'unit' },
  { kode: 'returned', nama: 'Dikembalikan', namaPanjang: 'Dikembalikan ke CSSD', urutan: 10, aktor: 'unit' },
]

/** 8 tahap yang tercetak pada lembar putaran (tanpa pengeringan & pengembalian). */
export const TAHAP_LEMBAR_CETAK = [
  'received',
  'sorting',
  'washing',
  'packaging',
  'sterilized',
  'stored',
  'distributed',
  'opened',
]

export const KEMASAN = [
  { nilai: 'kertas', label: 'Kertas' },
  { nilai: 'pouch', label: 'Pouch' },
  { nilai: 'container', label: 'Container' },
]

export const PENYEBAB_DOWNTIME = [
  { nilai: 'mesin_error', label: 'Mesin error / rusak' },
  { nilai: 'listrik', label: 'Listrik mati' },
  { nilai: 'air', label: 'Air tidak tersedia' },
  { nilai: 'lain', label: 'Lain-lain' },
]

export function tahapDariKode(kode) {
  return DAFTAR_TAHAP.find((t) => t.kode === kode) || { kode, nama: kode || '—', namaPanjang: kode || '—', urutan: 0 }
}

export function labelTahap(kode) {
  return tahapDariKode(kode).nama
}

export function labelTahapPanjang(kode) {
  return tahapDariKode(kode).namaPanjang
}

export function tahapBerikutnya(kode) {
  const tahap = DAFTAR_TAHAP.find((t) => t.kode === kode)
  if (!tahap) return null
  return DAFTAR_TAHAP.find((t) => t.urutan === tahap.urutan + 1) || null
}

export function labelKemasan(nilai) {
  return KEMASAN.find((k) => k.nilai === nilai)?.label || '—'
}

export function labelPenyebab(nilai) {
  return PENYEBAB_DOWNTIME.find((p) => p.nilai === nilai)?.label || nilai || '—'
}

/** Peran yang boleh memproses tahap tertentu (selaras dengan RPC proses_tahap). */
export function peranBolehProsesTahap(peran, tahap) {
  if (peran === 'admin') return true
  if (peran === 'cssd') return true
  if (peran === 'unit') return tahap === 'opened' || tahap === 'returned'
  return false
}

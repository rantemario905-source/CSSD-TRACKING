/**
 * ==========================================================================
 * Format tanggal, waktu, durasi, periode laporan, dan kode scan
 * Fungsi murni (tanpa React / Supabase) agar mudah diuji dengan node --test.
 * ==========================================================================
 */

const LOKASI = 'id-ID'

/** Ubah nilai apa pun menjadi Date yang valid, atau null. */
export function keDate(nilai) {
  if (nilai === null || nilai === undefined || nilai === '') return null
  const tanggal = nilai instanceof Date ? nilai : new Date(nilai)
  return Number.isNaN(tanggal.getTime()) ? null : tanggal
}

/** 18 Des 2026 */
export function formatTanggal(nilai) {
  const d = keDate(nilai)
  if (!d) return '—'
  return new Intl.DateTimeFormat(LOKASI, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

/** 18 Des 2026, 07.30 */
export function formatTanggalWaktu(nilai) {
  const d = keDate(nilai)
  if (!d) return '—'
  return new Intl.DateTimeFormat(LOKASI, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

/** 18 Desember 2026 */
export function formatTanggalPanjang(nilai) {
  const d = keDate(nilai)
  if (!d) return '—'
  return new Intl.DateTimeFormat(LOKASI, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d)
}

/** 07.30 */
export function formatJam(nilai) {
  const d = keDate(nilai)
  if (!d) return '—'
  return new Intl.DateTimeFormat(LOKASI, { hour: '2-digit', minute: '2-digit' }).format(d)
}

/** YYYY-MM-DD menurut waktu perangkat (untuk <input type="date">) */
export function tanggalLokalInput(nilai = new Date()) {
  const d = keDate(nilai)
  if (!d) return ''
  const tahun = d.getFullYear()
  const bulan = String(d.getMonth() + 1).padStart(2, '0')
  const hari = String(d.getDate()).padStart(2, '0')
  return `${tahun}-${bulan}-${hari}`
}

/** Ubah nilai <input type="date"> (YYYY-MM-DD) menjadi Date lokal, atau null. */
export function parseTanggalInput(teks) {
  if (typeof teks !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(teks)) return null
  const [tahun, bulan, hari] = teks.split('-').map(Number)
  const d = new Date(tahun, bulan - 1, hari)
  if (d.getFullYear() !== tahun || d.getMonth() !== bulan - 1 || d.getDate() !== hari) return null
  return d
}

/** Selisih menit (dibulatkan ke bawah), minimal 0. */
export function durasiMenit(mulai, selesai = new Date()) {
  const a = keDate(mulai)
  const b = keDate(selesai)
  if (!a || !b) return 0
  return Math.max(0, Math.floor((b.getTime() - a.getTime()) / 60000))
}

/** 75 → "1 jam 15 menit"; 45 → "45 menit" */
export function formatDurasi(menit) {
  const total = Math.max(0, Math.floor(Number(menit) || 0))
  if (total < 1) return 'kurang dari 1 menit'
  const jam = Math.floor(total / 60)
  const sisa = total % 60
  if (jam < 1) return `${sisa} menit`
  return sisa > 0 ? `${jam} jam ${sisa} menit` : `${jam} jam`
}

/**
 * Rentang laporan setengah terbuka [mulai, selesai) berdasarkan waktu lokal.
 * @param {'harian'|'mingguan'|'bulanan'} jenis
 * @param {Date} acuan
 */
export function rentangPeriode(jenis, acuan = new Date()) {
  const dasar = keDate(acuan) || new Date()
  const mulai = new Date(dasar.getFullYear(), dasar.getMonth(), dasar.getDate())
  let selesai

  if (jenis === 'mingguan') {
    // Minggu dimulai hari Senin
    const hari = mulai.getDay() // 0 = Minggu
    const geser = hari === 0 ? -6 : 1 - hari
    mulai.setDate(mulai.getDate() + geser)
    selesai = new Date(mulai.getFullYear(), mulai.getMonth(), mulai.getDate() + 7)
  } else if (jenis === 'bulanan') {
    mulai.setDate(1)
    selesai = new Date(mulai.getFullYear(), mulai.getMonth() + 1, 1)
  } else {
    selesai = new Date(mulai.getFullYear(), mulai.getMonth(), mulai.getDate() + 1)
  }

  const akhirTampil = new Date(selesai.getTime() - 1)
  let label
  if (jenis === 'harian') {
    label = new Intl.DateTimeFormat(LOKASI, { day: '2-digit', month: 'long', year: 'numeric' }).format(mulai)
  } else if (jenis === 'mingguan') {
    const fmt = new Intl.DateTimeFormat(LOKASI, { day: '2-digit', month: 'short', year: 'numeric' })
    label = `${fmt.format(mulai)} – ${fmt.format(akhirTampil)}`
  } else {
    label = new Intl.DateTimeFormat(LOKASI, { month: 'long', year: 'numeric' }).format(mulai)
  }

  return { jenis, mulai, selesai, label }
}

/** Ambil kode putaran dari teks hasil scan QR (PKT-YYMMDD-#####). */
export function normalisasiKodeScan(teks) {
  if (typeof teks !== 'string') return ''
  const cocok = teks.toUpperCase().match(/PKT-\d{6}-\d{5}/)
  if (cocok) return cocok[0]
  return teks.trim().toUpperCase()
}

/**
 * Ringkas checklist { namaAlat: boolean } → item yang tidak dicentang.
 * @returns {{ total: number, bermasalah: string[] }}
 */
export function ringkasChecklist(checklist) {
  if (!checklist || typeof checklist !== 'object') return { total: 0, bermasalah: [] }
  const entri = Object.entries(checklist)
  return {
    total: entri.length,
    bermasalah: entri.filter(([, nilai]) => nilai === false).map(([nama]) => nama),
  }
}

/** Ringkasan teks checklist untuk ditampilkan di riwayat / lembar cetak. */
export function teksChecklist(checklist) {
  const { total, bermasalah } = ringkasChecklist(checklist)
  if (total === 0) return 'Tidak ada item checklist'
  if (bermasalah.length === 0) return `Lengkap (${total} item)`
  return `Temuan: ${bermasalah.join(', ')}`
}

/** Presentase bulat; 0% bila total nol. */
export function persen(bagian, total) {
  const a = Number(bagian) || 0
  const b = Number(total) || 0
  if (b <= 0) return '0%'
  return `${Math.round((a / b) * 100)}%`
}

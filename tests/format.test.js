import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatDurasi,
  durasiMenit,
  tanggalLokalInput,
  parseTanggalInput,
  rentangPeriode,
  normalisasiKodeScan,
  ringkasChecklist,
  teksChecklist,
  persen,
  formatTanggal,
  formatTanggalWaktu,
} from '../src/utils/format.js'
import { pesanGalat } from '../src/utils/galat.js'
import { tahapBerikutnya, peranBolehProsesTahap, labelKemasan, labelPenyebab } from '../src/utils/tahap.js'

test('formatDurasi menampilkan menit dan jam dengan benar', () => {
  assert.equal(formatDurasi(0), 'kurang dari 1 menit')
  assert.equal(formatDurasi(45), '45 menit')
  assert.equal(formatDurasi(60), '1 jam')
  assert.equal(formatDurasi(75), '1 jam 15 menit')
  assert.equal(formatDurasi(150), '2 jam 30 menit')
  assert.equal(formatDurasi(-5), 'kurang dari 1 menit')
})

test('durasiMenit menghitung selisih dan menangani nilai tidak valid', () => {
  const a = new Date('2026-12-18T07:00:00+08:00')
  const b = new Date('2026-12-18T09:30:00+08:00')
  assert.equal(durasiMenit(a, b), 150)
  assert.equal(durasiMenit(b, a), 0)
  assert.equal(durasiMenit(null, b), 0)
  assert.equal(durasiMenit(a, null), 0)
})

test('tanggalLokalInput & parseTanggalInput konsisten waktu lokal', () => {
  const d = new Date(2026, 11, 8)
  assert.equal(tanggalLokalInput(d), '2026-12-08')
  const kembali = parseTanggalInput('2026-12-08')
  assert.equal(kembali.getFullYear(), 2026)
  assert.equal(kembali.getMonth(), 11)
  assert.equal(kembali.getDate(), 8)
  assert.equal(parseTanggalInput('2026-02-30'), null)
  assert.equal(parseTanggalInput('bukan-tanggal'), null)
})

test('rentangPeriode harian, mingguan (mulai Senin), dan bulanan', () => {
  const acuan = new Date(2026, 11, 20, 14, 30) // Minggu, 20 Des 2026
  const harian = rentangPeriode('harian', acuan)
  assert.equal(tanggalLokalInput(harian.mulai), '2026-12-20')
  assert.equal(tanggalLokalInput(harian.selesai), '2026-12-21')

  const mingguan = rentangPeriode('mingguan', acuan)
  assert.equal(tanggalLokalInput(mingguan.mulai), '2026-12-14') // Senin
  assert.equal(tanggalLokalInput(mingguan.selesai), '2026-12-21') // Senin berikutnya

  const mingguanSenin = rentangPeriode('mingguan', new Date(2026, 11, 14))
  assert.equal(tanggalLokalInput(mingguanSenin.mulai), '2026-12-14')
  assert.equal(tanggalLokalInput(mingguanSenin.selesai), '2026-12-21')

  const bulanan = rentangPeriode('bulanan', acuan)
  assert.equal(tanggalLokalInput(bulanan.mulai), '2026-12-01')
  assert.equal(tanggalLokalInput(bulanan.selesai), '2027-01-01')

  const desember = rentangPeriode('bulanan', new Date(2026, 0, 31))
  assert.equal(tanggalLokalInput(desember.mulai), '2026-01-01')
  assert.equal(tanggalLokalInput(desember.selesai), '2026-02-01')
})

test('normalisasiKodeScan mengambil kode PKT dari teks QR', () => {
  assert.equal(normalisasiKodeScan('PKT-261208-00012'), 'PKT-261208-00012')
  assert.equal(normalisasiKodeScan('  pkt-261208-00012 '), 'PKT-261208-00012')
  assert.equal(normalisasiKodeScan('https://contoh/PKT-261208-00012?x=1'), 'PKT-261208-00012')
  assert.equal(normalisasiKodeScan('abc'), 'ABC')
  assert.equal(normalisasiKodeScan(null), '')
})

test('ringkasChecklist & teksChecklist mendeteksi item tidak dicentang', () => {
  const hasil = ringkasChecklist({ Gunting: true, Pinset: false, Kasa: true })
  assert.equal(hasil.total, 3)
  assert.deepEqual(hasil.bermasalah, ['Pinset'])
  assert.equal(teksChecklist({ Gunting: true }), 'Lengkap (1 item)')
  assert.equal(teksChecklist({ Gunting: false, Pinset: false }), 'Temuan: Gunting, Pinset')
  assert.equal(teksChecklist({}), 'Tidak ada item checklist')
  assert.equal(teksChecklist(null), 'Tidak ada item checklist')
})

test('persen menghindari pembagian nol', () => {
  assert.equal(persen(0, 0), '0%')
  assert.equal(persen(1, 3), '33%')
  assert.equal(persen(2, 4), '50%')
})

test('format tanggal menghasilkan teks tidak kosong dan aman untuk null', () => {
  assert.equal(formatTanggal(null), '—')
  assert.equal(formatTanggalWaktu('bukan tanggal'), '—')
  assert.ok(formatTanggal(new Date(2026, 11, 8)).length > 0)
  assert.ok(formatTanggalWaktu(new Date(2026, 11, 8, 7, 30)).length > 0)
})

test('pesanGalat menerjemahkan error umum', () => {
  assert.equal(pesanGalat({ message: 'Invalid login credentials' }), 'Password atau akun ruangan salah.')
  assert.equal(pesanGalat({ message: 'Failed to fetch' }), 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.')
  assert.equal(pesanGalat({ message: 'permission denied for table putaran' }), 'Anda tidak memiliki akses untuk tindakan ini.')
  assert.equal(pesanGalat({ message: 'Checklist wajib diisi.' }), 'Checklist wajib diisi.')
  assert.equal(pesanGalat(null), '')
})

test('helper tahap: urutan berikutnya, peran, label', () => {
  assert.equal(tahapBerikutnya('received')?.kode, 'sorting')
  assert.equal(tahapBerikutnya('packaging')?.kode, 'sterilized')
  assert.equal(tahapBerikutnya('returned'), null)
  assert.equal(tahapBerikutnya('tidak-ada'), null)
  assert.equal(peranBolehProsesTahap('unit', 'opened'), true)
  assert.equal(peranBolehProsesTahap('unit', 'returned'), true)
  assert.equal(peranBolehProsesTahap('unit', 'sterilized'), false)
  assert.equal(peranBolehProsesTahap('cssd', 'sorting'), true)
  assert.equal(peranBolehProsesTahap('admin', 'distributed'), true)
  assert.equal(labelKemasan('pouch'), 'Pouch')
  assert.equal(labelKemasan(null), '—')
  assert.equal(labelPenyebab('mesin_error'), 'Mesin error / rusak')
  assert.equal(labelPenyebab('listrik'), 'Listrik mati')
})

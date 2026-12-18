import test from 'node:test'
import assert from 'node:assert/strict'
import {
  tahapBerikutPutaran,
  sudahKedaluwarsa,
  putaranAktif,
  ringkasMeta,
  daftarTanggalPeriode,
  tanggalLokalDari,
} from '../src/utils/putaran.js'
import { formatTanggalPanjang } from '../src/utils/format.js'

test('tahapBerikutPutaran mengikuti alur & aturan indikator gagal', () => {
  assert.equal(tahapBerikutPutaran(null), null)
  assert.equal(tahapBerikutPutaran({ aktif: false, tahap_sekarang: 'distributed' }), null)
  assert.equal(tahapBerikutPutaran({ aktif: true, tahap_sekarang: 'received' })?.kode, 'sorting')
  assert.equal(
    tahapBerikutPutaran({ aktif: true, tahap_sekarang: 'packaging', indikator_lulus: true })?.kode,
    'sterilized',
  )
  // Indikator gagal: wajib kemas ulang dulu
  assert.equal(
    tahapBerikutPutaran({ aktif: true, tahap_sekarang: 'packaging', indikator_lulus: false })?.kode,
    'packaging',
  )
  assert.equal(tahapBerikutPutaran({ aktif: true, tahap_sekarang: 'returned' }), null)
})

test('sudahKedaluwarsa membandingkan berlaku_sampai dengan waktu sekarang', () => {
  const sekarang = new Date('2026-12-20T10:00:00+08:00')
  assert.equal(sudahKedaluwarsa({ berlaku_sampai: '2026-12-19T10:00:00+08:00' }, sekarang), true)
  assert.equal(sudahKedaluwarsa({ berlaku_sampai: '2026-12-21T10:00:00+08:00' }, sekarang), false)
  assert.equal(sudahKedaluwarsa({ berlaku_sampai: null }, sekarang), false)
  assert.equal(sudahKedaluwarsa({ berlaku_sampai: 'bukan tanggal' }, sekarang), false)
  assert.equal(sudahKedaluwarsa(null), false)
})

test('putaranAktif & ringkasMeta', () => {
  assert.equal(putaranAktif({ aktif: true }), true)
  assert.equal(putaranAktif({ aktif: false }), false)
  assert.equal(putaranAktif(null), false)

  assert.deepEqual(ringkasMeta(null), [])
  assert.deepEqual(ringkasMeta('bukan objek'), [])
  const ringkas = ringkasMeta({
    kemasan: 'pouch',
    batch_kode: 'B-261218-001',
    indikator_lulus: false,
    ruangan_nama: 'UGD',
    ada_temuan: true,
    ulang: true,
  })
  assert.ok(ringkas.includes('Kemasan: Pouch'))
  assert.ok(ringkas.includes('Batch: B-261218-001'))
  assert.ok(ringkas.includes('Indikator: gagal'))
  assert.ok(ringkas.includes('Tujuan: UGD'))
  assert.ok(ringkas.includes('Ada temuan'))
  assert.ok(ringkas.includes('Kemas ulang'))
})

test('daftarTanggalPeriode menghasilkan tanggal lokal sesuai rentang', () => {
  const pekan = daftarTanggalPeriode(new Date(2026, 11, 14), new Date(2026, 11, 21))
  assert.equal(pekan.length, 7)
  assert.equal(pekan[0], '2026-12-14')
  assert.equal(pekan[6], '2026-12-20')

  const lintasTahun = daftarTanggalPeriode(new Date(2026, 11, 30), new Date(2027, 0, 2))
  assert.deepEqual(lintasTahun, ['2026-12-30', '2026-12-31', '2027-01-01'])

  assert.deepEqual(daftarTanggalPeriode(new Date(2026, 11, 21), new Date(2026, 11, 21)), [])
})

test('tanggalLokalDari & formatTanggalPanjang aman untuk nilai tidak valid', () => {
  assert.equal(tanggalLokalDari(new Date(2026, 11, 8, 23, 5)), '2026-12-08')
  assert.equal(tanggalLokalDari('bukan tanggal'), '')
  assert.equal(formatTanggalPanjang(null), '—')
  assert.ok(formatTanggalPanjang(new Date(2026, 11, 18)).length > 0)
})

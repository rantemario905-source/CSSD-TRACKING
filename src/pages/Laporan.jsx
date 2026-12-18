/**
 * ==========================================================================
 * Laporan — harian, mingguan, dan bulanan
 * --------------------------------------------------------------------------
 * - Harian   : ringkasan angka + rincian kejadian tahap
 * - Mingguan : rekap per hari + indikator + downtime
 * - Bulanan  : indikator mutu + rekap per hari + batch + downtime
 * Tampilan berupa lembar A4 siap cetak (.lembar-laporan).
 * ==========================================================================
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import KopCetak from '../components/KopCetak.jsx'
import {
  ambilBatchPeriode,
  ambilDowntimePeriode,
  ambilEventPeriode,
} from '../services/cssdService.js'
import {
  durasiMenit,
  formatDurasi,
  formatTanggalWaktu,
  parseTanggalInput,
  persen,
  rentangPeriode,
  ringkasChecklist,
  tanggalLokalInput,
  teksChecklist,
} from '../utils/format.js'
import { pesanGalat } from '../utils/galat.js'
import {
  daftarTanggalPeriode,
  ringkasMeta,
  tanggalLokalDari,
} from '../utils/putaran.js'
import { DAFTAR_TAHAP, labelPenyebab, labelTahapPanjang } from '../utils/tahap.js'
import {
  Alert,
  Button,
  Field,
  Input,
  KeadaanKosong,
  Spinner,
} from '../components/ui/index.js'

const JENIS = [
  { nilai: 'harian', label: 'Harian' },
  { nilai: 'mingguan', label: 'Mingguan' },
  { nilai: 'bulanan', label: 'Bulanan' },
]

function BarisKosong({ kolom, pesan }) {
  return (
    <tr>
      <td colSpan={kolom} className="kosong">
        {pesan}
      </td>
    </tr>
  )
}

function keteranganEvent(e) {
  const bagian = [teksChecklist(e.meta.checklist), ...e.infoMeta].filter(Boolean).join(' · ')
  return e.meta.catatan ? `${bagian}. Catatan: ${e.meta.catatan}` : bagian
}

function tanggalPendek(ymd) {
  const d = parseTanggalInput(ymd)
  if (!d) return ymd
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(d)
}

export default function Laporan() {
  const [searchParams, setSearchParams] = useSearchParams()

  const jenisParam = searchParams.get('jenis')
  const jenis = JENIS.some((j) => j.nilai === jenisParam) ? jenisParam : 'harian'
  const tanggal = searchParams.get('tanggal') || tanggalLokalInput(new Date())
  const [versi, setVersi] = useState(0)

  const periode = useMemo(
    () => rentangPeriode(jenis, parseTanggalInput(tanggal) || new Date()),
    [jenis, tanggal],
  )
  const mulaiIso = periode.mulai.toISOString()
  const selesaiIso = periode.selesai.toISOString()

  const [events, setEvents] = useState([])
  const [batches, setBatches] = useState([])
  const [downtimes, setDowntimes] = useState([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState(null)

  const ubahParam = useCallback(
    (perubahan) => {
      setSearchParams(
        (lama) => {
          const baru = new URLSearchParams(lama)
          for (const [k, v] of Object.entries(perubahan)) {
            if (v === '' || v === null || v === undefined) baru.delete(k)
            else baru.set(k, String(v))
          }
          return baru
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  useEffect(() => {
    let aktif = true
    setMemuat(true)
    setGalat(null)
    setEvents([])
    setBatches([])
    setDowntimes([])
    Promise.all([
      ambilEventPeriode(mulaiIso, selesaiIso),
      ambilBatchPeriode(mulaiIso, selesaiIso),
      ambilDowntimePeriode(mulaiIso, selesaiIso),
    ])
      .then(([ev, ba, dt]) => {
        if (!aktif) return
        setEvents(ev)
        setBatches(ba)
        setDowntimes(dt)
      })
      .catch((err) => {
        if (aktif) setGalat(pesanGalat(err))
      })
      .finally(() => {
        if (aktif) setMemuat(false)
      })
    return () => {
      aktif = false
    }
  }, [mulaiIso, selesaiIso, versi])

  // ------------------------------------------------------------ Turunan data
  const barisEvent = useMemo(
    () =>
      events.map((e) => {
        const meta = e.meta && typeof e.meta === 'object' ? e.meta : {}
        const { bermasalah } = ringkasChecklist(meta.checklist)
        return { ...e, meta, checklistBermasalah: bermasalah, infoMeta: ringkasMeta(meta) }
      }),
    [events],
  )

  const barisDowntime = useMemo(() => {
    const acuan = new Date()
    return downtimes.map((d) => ({
      ...d,
      durasi: durasiMenit(d.mulai, d.selesai || acuan),
    }))
  }, [downtimes])

  const barisBatch = useMemo(
    () =>
      batches.map((b) => {
        const daftar = b.putaran || []
        return {
          ...b,
          jumlahPutaran: daftar.length,
          lulus: daftar.filter((p) => p.indikator_lulus === true).length,
          gagal: daftar.filter((p) => p.indikator_lulus === false).length,
        }
      }),
    [batches],
  )

  const ringkasan = useMemo(() => {
    const perTahap = Object.fromEntries(DAFTAR_TAHAP.map((t) => [t.kode, 0]))
    let terima = 0
    let lulus = 0
    let gagal = 0
    let temuan = 0
    let checklistBermasalah = 0

    for (const e of barisEvent) {
      if (perTahap[e.tahap_kode] !== undefined) perTahap[e.tahap_kode] += 1
      if (e.tahap_kode === 'received') terima += 1
      if (e.tahap_kode === 'sterilized') {
        if (e.meta.indikator_lulus === true) lulus += 1
        else if (e.meta.indikator_lulus === false) gagal += 1
      }
      if (e.meta.ada_temuan === true) temuan += 1
      if (e.checklistBermasalah.length > 0) checklistBermasalah += 1
    }

    const totalSteril = lulus + gagal
    const menitDowntime = barisDowntime.reduce((jumlah, d) => jumlah + d.durasi, 0)

    return {
      perTahap,
      terima,
      lulus,
      gagal,
      totalSteril,
      persentaseLulus: persen(lulus, totalSteril),
      temuan,
      checklistBermasalah,
      totalEvent: barisEvent.length,
      jumlahBatch: barisBatch.length,
      jumlahDowntime: barisDowntime.length,
      menitDowntime,
    }
  }, [barisEvent, barisBatch, barisDowntime])

  const barisHari = useMemo(() => {
    const daftarTanggal = daftarTanggalPeriode(periode.mulai, periode.selesai)
    const peta = new Map(
      daftarTanggal.map((t) => [
        t,
        { tanggal: t, event: 0, terima: 0, lulus: 0, gagal: 0, temuan: 0, batch: 0, downtime: 0, menit: 0 },
      ]),
    )

    for (const e of barisEvent) {
      const baris = peta.get(tanggalLokalDari(e.waktu))
      if (!baris) continue
      baris.event += 1
      if (e.tahap_kode === 'received') baris.terima += 1
      if (e.tahap_kode === 'sterilized') {
        if (e.meta.indikator_lulus === true) baris.lulus += 1
        else if (e.meta.indikator_lulus === false) baris.gagal += 1
      }
      if (e.meta.ada_temuan === true) baris.temuan += 1
    }
    for (const b of barisBatch) {
      const baris = peta.get(tanggalLokalDari(b.dibuat_pada))
      if (baris) baris.batch += 1
    }
    for (const d of barisDowntime) {
      const baris = peta.get(tanggalLokalDari(d.mulai))
      if (baris) {
        baris.downtime += 1
        baris.menit += d.durasi
      }
    }
    return [...peta.values()]
  }, [periode, barisEvent, barisBatch, barisDowntime])

  const judulLaporan = `LAPORAN ${jenis.toUpperCase()} PEMROSESAN INSTRUMEN CSSD`
  const tercetak = formatTanggalWaktu(new Date())

  const blokRingkasan = (
    <section>
      <h2 className="mt-3 mb-1 text-[10pt] font-bold">A. Ringkasan</h2>
      <table className="tabel-cetak">
        <thead>
          <tr>
            <th className="w-[45%]">Indikator</th>
            <th>Nilai</th>
            <th className="w-[40%]">Keterangan</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Penerimaan set (tahap Penerimaan)</td>
            <td className="tengah">{ringkasan.terima} set</td>
            <td>Set kotor yang diterima CSSD pada periode ini</td>
          </tr>
          <tr>
            <td>Sterilisasi lulus</td>
            <td className="tengah">{ringkasan.lulus} kali</td>
            <td>Indikator kimia berubah warna sesuai standar</td>
          </tr>
          <tr>
            <td>Sterilisasi gagal</td>
            <td className="tengah">{ringkasan.gagal} kali</td>
            <td>Set wajib dikemas ulang &amp; disterilisasi ulang</td>
          </tr>
          <tr>
            <td>Persentase sterilisasi lulus</td>
            <td className="tengah">{ringkasan.persentaseLulus}</td>
            <td>
              {ringkasan.lulus} lulus dari {ringkasan.totalSteril} pemeriksaan sterilisasi
            </td>
          </tr>
          <tr>
            <td>Temuan saat proses</td>
            <td className="tengah">{ringkasan.temuan} kali</td>
            <td>Alat rusak / tidak lengkap saat dibuka, dikembalikan, atau disortir</td>
          </tr>
          <tr>
            <td>Checklist tidak lengkap</td>
            <td className="tengah">{ringkasan.checklistBermasalah} kali</td>
            <td>Minimal satu item alat tidak tercentang pada satu tahap</td>
          </tr>
          <tr>
            <td>Total catatan tahap</td>
            <td className="tengah">{ringkasan.totalEvent} catatan</td>
            <td>Seluruh tahap yang tercatat pada periode ini</td>
          </tr>
          <tr>
            <td>Batch sterilisasi</td>
            <td className="tengah">{ringkasan.jumlahBatch} batch</td>
            <td>Batch autoklaf yang dimulai pada periode ini</td>
          </tr>
          <tr>
            <td>Downtime</td>
            <td className="tengah">
              {ringkasan.jumlahDowntime} kejadian ·{' '}
              {ringkasan.menitDowntime > 0 ? formatDurasi(ringkasan.menitDowntime) : '0 menit'}
            </td>
            <td>Total waktu henti operasional yang tercatat</td>
          </tr>
        </tbody>
      </table>
    </section>
  )

  const blokIndikatorMutu = (
    <section>
      <h2 className="mt-3 mb-1 text-[10pt] font-bold">A. Indikator Mutu</h2>
      <table className="tabel-cetak">
        <thead>
          <tr>
            <th className="w-[8%]">No</th>
            <th>Indikator</th>
            <th className="w-[28%]">Capaian</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['Jumlah set diterima', `${ringkasan.terima} set`],
            ['Sterilisasi lulus', `${ringkasan.lulus} kali`],
            ['Sterilisasi gagal', `${ringkasan.gagal} kali`],
            ['Persentase sterilisasi lulus', ringkasan.persentaseLulus],
            ['Temuan saat proses', `${ringkasan.temuan} kali`],
            ['Checklist tidak lengkap', `${ringkasan.checklistBermasalah} kali`],
            ['Jumlah batch sterilisasi', `${ringkasan.jumlahBatch} batch`],
            ['Downtime', `${ringkasan.jumlahDowntime} kejadian`],
            [
              'Total waktu downtime',
              ringkasan.menitDowntime > 0 ? formatDurasi(ringkasan.menitDowntime) : '0 menit',
            ],
          ].map(([nama, nilai], idx) => (
            <tr key={nama}>
              <td className="tengah">{idx + 1}</td>
              <td>{nama}</td>
              <td className="tengah">{nilai}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )

  const blokRekapHarian = (
    <section>
      <h2 className="mt-3 mb-1 text-[10pt] font-bold">
        {jenis === 'mingguan' ? 'B. Rekap Harian' : 'B. Rekap Harian (Per Tanggal)'}
      </h2>
      <table className="tabel-cetak">
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>Catatan</th>
            <th>Terima</th>
            <th>Steril lulus</th>
            <th>Steril gagal</th>
            <th>Temuan</th>
            <th>Batch</th>
            <th>Downtime</th>
            <th>Durasi downtime</th>
          </tr>
        </thead>
        <tbody>
          {barisHari.map((h) => (
            <tr key={h.tanggal}>
              <td>{tanggalPendek(h.tanggal)}</td>
              <td className="tengah">{h.event}</td>
              <td className="tengah">{h.terima}</td>
              <td className="tengah">{h.lulus}</td>
              <td className="tengah">{h.gagal}</td>
              <td className="tengah">{h.temuan}</td>
              <td className="tengah">{h.batch}</td>
              <td className="tengah">{h.downtime}</td>
              <td className="tengah">{h.menit > 0 ? formatDurasi(h.menit) : '—'}</td>
            </tr>
          ))}
          <tr>
            <td className="font-bold">Total</td>
            <td className="tengah font-bold">{ringkasan.totalEvent}</td>
            <td className="tengah font-bold">{ringkasan.terima}</td>
            <td className="tengah font-bold">{ringkasan.lulus}</td>
            <td className="tengah font-bold">{ringkasan.gagal}</td>
            <td className="tengah font-bold">{ringkasan.temuan}</td>
            <td className="tengah font-bold">{ringkasan.jumlahBatch}</td>
            <td className="tengah font-bold">{ringkasan.jumlahDowntime}</td>
            <td className="tengah font-bold">
              {ringkasan.menitDowntime > 0 ? formatDurasi(ringkasan.menitDowntime) : '—'}
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  )

  const blokPerTahap = (
    <section>
      <h2 className="mt-3 mb-1 text-[10pt] font-bold">B. Rekap per Tahap</h2>
      <table className="tabel-cetak">
        <thead>
          <tr>
            <th className="w-[10%]">No</th>
            <th>Tahap</th>
            <th className="w-[25%]">Jumlah catatan</th>
          </tr>
        </thead>
        <tbody>
          {DAFTAR_TAHAP.map((t, idx) => (
            <tr key={t.kode}>
              <td className="tengah">{idx + 1}</td>
              <td>{t.namaPanjang}</td>
              <td className="tengah">{ringkasan.perTahap[t.kode] || 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )

  const blokRincianEvent = (
    <section>
      <h2 className="mt-3 mb-1 text-[10pt] font-bold">C. Rincian Kejadian Tahap</h2>
      <table className="tabel-cetak">
        <thead>
          <tr>
            <th className="w-[5%]">No</th>
            <th className="w-[15%]">Waktu</th>
            <th className="w-[16%]">Kode putaran</th>
            <th>Set alat</th>
            <th className="w-[14%]">Tahap</th>
            <th className="w-[13%]">Petugas</th>
            <th className="w-[24%]">Keterangan</th>
          </tr>
        </thead>
        <tbody>
          {barisEvent.length === 0 ? (
            <BarisKosong kolom={7} pesan="Tidak ada catatan tahap pada periode ini." />
          ) : (
            barisEvent.map((e, idx) => (
              <tr key={e.id}>
                <td className="tengah">{idx + 1}</td>
                <td>{formatTanggalWaktu(e.waktu)}</td>
                <td className="font-mono">{e.putaran?.kode || '—'}</td>
                <td>{e.putaran?.set_alat?.nama || '—'}</td>
                <td>{labelTahapPanjang(e.tahap_kode)}</td>
                <td>{e.petugas?.nama || '—'}</td>
                <td>{keteranganEvent(e)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  )

  const blokBatch = (
    <section>
      <h2 className="mt-3 mb-1 text-[10pt] font-bold">
        {jenis === 'bulanan' ? 'C. Batch Sterilisasi' : 'Batch Sterilisasi'}
      </h2>
      <table className="tabel-cetak">
        <thead>
          <tr>
            <th className="w-[5%]">No</th>
            <th className="w-[16%]">Kode batch</th>
            <th className="w-[15%]">Tanggal mulai</th>
            <th>Mesin</th>
            <th className="w-[16%]">Parameter</th>
            <th className="w-[13%]">Petugas</th>
            <th className="w-[10%]">Putaran</th>
            <th className="w-[12%]">Indikator</th>
          </tr>
        </thead>
        <tbody>
          {barisBatch.length === 0 ? (
            <BarisKosong kolom={8} pesan="Tidak ada batch sterilisasi pada periode ini." />
          ) : (
            barisBatch.map((b, idx) => (
              <tr key={b.id}>
                <td className="tengah">{idx + 1}</td>
                <td className="font-mono">{b.kode}</td>
                <td>{formatTanggalWaktu(b.dibuat_pada)}</td>
                <td>
                  {b.mesin}
                  {b.muatan ? ` — ${b.muatan}` : ''}
                </td>
                <td>
                  {b.suhu} °C · {b.tekanan} bar · {b.durasi_menit} menit
                </td>
                <td>{b.petugas?.nama || '—'}</td>
                <td className="tengah">{b.jumlahPutaran}</td>
                <td className="tengah">
                  {b.lulus} lulus · {b.gagal} gagal
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  )

  const blokDowntime = (
    <section>
      <h2 className="mt-3 mb-1 text-[10pt] font-bold">
        {jenis === 'harian' ? 'D. Downtime' : jenis === 'mingguan' ? 'C. Downtime' : 'D. Downtime'}
      </h2>
      <table className="tabel-cetak">
        <thead>
          <tr>
            <th className="w-[5%]">No</th>
            <th className="w-[15%]">Kode</th>
            <th className="w-[16%]">Mulai</th>
            <th className="w-[16%]">Selesai</th>
            <th className="w-[13%]">Durasi</th>
            <th className="w-[16%]">Penyebab</th>
            <th>Catatan</th>
          </tr>
        </thead>
        <tbody>
          {barisDowntime.length === 0 ? (
            <BarisKosong kolom={7} pesan="Tidak ada downtime pada periode ini." />
          ) : (
            barisDowntime.map((d, idx) => (
              <tr key={d.id}>
                <td className="tengah">{idx + 1}</td>
                <td className="font-mono">{d.kode}</td>
                <td>{formatTanggalWaktu(d.mulai)}</td>
                <td>{d.selesai ? formatTanggalWaktu(d.selesai) : 'Belum selesai'}</td>
                <td className="tengah">{formatDurasi(d.durasi)}</td>
                <td>{labelPenyebab(d.penyebab)}</td>
                <td>
                  {d.catatan || '—'}
                  {d.petugas?.nama ? ` (${d.petugas.nama})` : ''}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  )

  return (
    <div className="space-y-4">
      <header className="tanpa-cetak">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">Laporan</h1>
        <p className="mt-1 text-sm text-slate-500">
          Laporan harian, mingguan, dan bulanan pemrosesan instrumen CSSD. Tekan cetak untuk
          mencetak lembar A4.
        </p>
      </header>

      <section
        className="kartu tanpa-cetak space-y-3 p-3 sm:p-4"
        aria-label="Pilihan periode laporan"
      >
        <div
          role="tablist"
          aria-label="Jenis laporan"
          className="inline-flex w-full gap-1 rounded-kontrol border border-slate-200 bg-white p-1 sm:w-auto"
        >
          {JENIS.map((j) => (
            <button
              key={j.nilai}
              type="button"
              role="tab"
              aria-selected={jenis === j.nilai}
              onClick={() => ubahParam({ jenis: j.nilai })}
              className={`min-h-[44px] flex-1 rounded-kontrol px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen sm:flex-none ${
                jenis === j.nilai ? 'bg-aksen text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {j.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <Field
            label={jenis === 'harian' ? 'Tanggal laporan' : jenis === 'mingguan' ? 'Pilih tanggal dalam minggu' : 'Pilih tanggal dalam bulan'}
            htmlFor="tanggalLaporan"
            className="w-full sm:w-auto"
          >
            <Input
              id="tanggalLaporan"
              type="date"
              value={tanggal}
              onChange={(e) => ubahParam({ tanggal: e.target.value })}
              className="sm:w-56"
            />
          </Field>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="sekunder"
              size="sm"
              onClick={() => ubahParam({ tanggal: tanggalLokalInput(new Date()) })}
            >
              Hari ini
            </Button>
            <Button
              variant="sekunder"
              size="sm"
              onClick={() => setVersi((v) => v + 1)}
              memuat={memuat}
            >
              Muat ulang
            </Button>
            <Button size="sm" onClick={() => window.print()} disabled={memuat || Boolean(galat)}>
              Cetak Laporan
            </Button>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Periode: <strong className="font-semibold text-slate-700">{periode.label}</strong>
        </p>
      </section>

      {galat && (
        <Alert variant="bahaya" title="Data laporan gagal dimuat" className="tanpa-cetak">
          <p>{galat}</p>
          <Button variant="sekunder" size="sm" className="mt-2" onClick={() => setVersi((v) => v + 1)}>
            Coba lagi
          </Button>
        </Alert>
      )}

      {memuat && events.length === 0 && batches.length === 0 && downtimes.length === 0 ? (
        <div className="flex justify-center py-10">
          <Spinner label="Memuat laporan…" />
        </div>
      ) : galat ? (
        <div className="tanpa-cetak">
          <KeadaanKosong
            judul="Laporan belum dapat ditampilkan"
            pesan="Perbaiki koneksi lalu muat ulang laporan."
          />
        </div>
      ) : (
        <div className="area-cetak">
          <article className="lembar-laporan" aria-label={`Pratinjau ${judulLaporan}`}>
            <KopCetak />
            <h1 className="judul-cetak">{judulLaporan}</h1>
            <p className="mb-2 text-center text-[9pt]">Periode: {periode.label}</p>

            {jenis === 'harian' && (
              <>
                {blokRingkasan}
                {blokPerTahap}
                {blokRincianEvent}
                {blokDowntime}
              </>
            )}

            {jenis === 'mingguan' && (
              <>
                {blokRingkasan}
                {blokRekapHarian}
                {blokDowntime}
              </>
            )}

            {jenis === 'bulanan' && (
              <>
                {blokIndikatorMutu}
                {blokRekapHarian}
                {blokBatch}
                {blokDowntime}
              </>
            )}

            <div className="ttd-cetak">
              <div className="kolom">
                <p>Petugas CSSD</p>
                <div className="ruang" />
                <p className="nama">&nbsp;</p>
              </div>
              <div className="kolom">
                <p>
                  Mengetahui,
                  <br />
                  Kepala Ruangan CSSD
                </p>
                <div className="ruang" />
                <p className="nama">&nbsp;</p>
              </div>
            </div>

            <div className="footer-cetak">
              <span>Dicetak: {tercetak}</span>
              <span>CSSD Tracing · RSUD Aji Muhammad Idris</span>
            </div>
          </article>
        </div>
      )}
    </div>
  )
}

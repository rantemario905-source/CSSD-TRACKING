/**
 * ==========================================================================
 * Cetak Lembar Putaran — 2 salinan A4 (Arsip CSSD & Unit Pengguna)
 * --------------------------------------------------------------------------
 * Memuat 8 tahap pada lembar putaran beserta baris tanggal pengambilan unit
 * dan tanggal pengembalian. Hanya tersedia setelah tahap Pengemasan.
 * ==========================================================================
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import KopCetak from '../components/KopCetak.jsx'
import QrKode from '../components/QrKode.jsx'
import {
  ambilDowntimePeriode,
  ambilPutaranById,
  ambilRiwayatPutaran,
} from '../services/cssdService.js'
import {
  durasiMenit,
  formatDurasi,
  formatTanggal,
  formatTanggalWaktu,
  teksChecklist,
} from '../utils/format.js'
import { pesanGalat } from '../utils/galat.js'
import { ringkasMeta } from '../utils/putaran.js'
import {
  TAHAP_LEMBAR_CETAK,
  labelKemasan,
  labelPenyebab,
  labelTahap,
} from '../utils/tahap.js'
import { Alert, Button, IkonChevronKanan, LayarMemuat } from '../components/ui/index.js'

const SALINAN = ['Arsip CSSD', 'Unit Pengguna']
const TAHAP_CSSD = [
  'received',
  'sorting',
  'washing',
  'drying',
  'packaging',
  'sterilized',
  'stored',
  'distributed',
]

function keteranganTahap(event) {
  if (!event) return '—'
  const meta = event.meta && typeof event.meta === 'object' ? event.meta : {}
  const bagian = [teksChecklist(meta.checklist), ...ringkasMeta(meta)].filter(Boolean).join(' · ')
  return meta.catatan ? `${bagian}. ${meta.catatan}` : bagian || '—'
}

function petugasTerbaru(peta, daftarKode) {
  const kandidat = daftarKode
    .map((k) => peta[k])
    .filter(Boolean)
    .sort((a, b) => new Date(b.waktu).getTime() - new Date(a.waktu).getTime())
  return kandidat[0]?.petugas?.nama || ''
}

export default function CetakPutaran() {
  const { id } = useParams()
  const [paket, setPaket] = useState(null)
  const [riwayat, setRiwayat] = useState([])
  const [downtime, setDowntime] = useState([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState(null)

  useEffect(() => {
    let aktif = true
    setMemuat(true)
    setGalat(null)
    ;(async () => {
      try {
        const data = await ambilPutaranById(id)
        if (!aktif) return
        if (!data) {
          setPaket(null)
          return
        }
        const log = await ambilRiwayatPutaran(data.id)
        if (!aktif) return
        setPaket(data)
        setRiwayat(log)

        if (data.tanggal_kemas) {
          const mulai = new Date(data.dibuat_pada)
          const kembali = log.find((e) => e.tahap_kode === 'returned')
          const selesai = kembali ? new Date(new Date(kembali.waktu).getTime() + 1000) : new Date()
          if (Number.isFinite(mulai.getTime()) && selesai > mulai) {
            const dt = await ambilDowntimePeriode(mulai.toISOString(), selesai.toISOString())
            if (aktif) setDowntime(dt)
          }
        }
      } catch (err) {
        if (aktif) setGalat(pesanGalat(err))
      } finally {
        if (aktif) setMemuat(false)
      }
    })()
    return () => {
      aktif = false
    }
  }, [id])

  // Riwayat datang terbaru lebih dulu → kemunculan pertama = catatan terakhir tahap
  const petaTahap = useMemo(() => {
    const peta = {}
    for (const e of riwayat) {
      if (!peta[e.tahap_kode]) peta[e.tahap_kode] = e
    }
    return peta
  }, [riwayat])

  const pengambilan = petaTahap.distributed || null
  const pengembalian = petaTahap.returned || null
  const namaPetugasCssd = petugasTerbaru(petaTahap, TAHAP_CSSD)
  const namaPetugasUnit = petugasTerbaru(petaTahap, ['opened', 'returned'])
  const tercetak = formatTanggalWaktu(new Date())

  if (memuat) return <LayarMemuat pesan="Memuat lembar putaran…" />

  return (
    <div className="min-h-[100dvh] bg-slate-100">
      <div className="tanpa-cetak mx-auto w-full max-w-3xl px-3 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/papan"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-kontrol px-2 text-sm font-semibold text-aksen-700 hover:bg-aksen-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
          >
            <IkonChevronKanan className="h-4 w-4 rotate-180" />
            Kembali ke Papan Status
          </Link>
          <div className="flex flex-wrap gap-2">
            {paket?.tanggal_kemas && (
              <Link
                to={`/cetak/label/${paket.id}`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
              >
                Label QR
              </Link>
            )}
            <Button onClick={() => window.print()} disabled={!paket?.tanggal_kemas}>
              Cetak 2 Lembar
            </Button>
          </div>
        </div>

        <h1 className="mt-4 text-xl font-extrabold tracking-tight text-slate-900">
          Cetak Lembar Putaran
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Dua salinan A4 tercetak sekaligus: <strong>Arsip CSSD</strong> dan{' '}
          <strong>Unit Pengguna</strong>.
        </p>

        {galat && (
          <Alert variant="bahaya" title="Data putaran gagal dimuat" className="mt-4">
            {galat}
          </Alert>
        )}

        {!memuat && !galat && !paket && (
          <Alert variant="peringatan" title="Putaran tidak ditemukan" className="mt-4">
            Putaran yang diminta tidak tersedia atau bukan milik ruangan Anda.
          </Alert>
        )}

        {paket && !paket.tanggal_kemas && (
          <Alert variant="peringatan" title="Lembar putaran belum dapat dicetak" className="mt-4">
            <p>
              Putaran <strong className="font-mono">{paket.kode}</strong> belum melewati tahap
              Pengemasan. Lembar putaran dicetak setelah pengemasan agar nomor kode dan batch sudah
              tetap.
            </p>
            <Link
              to={`/proses?kode=${encodeURIComponent(paket.kode)}`}
              className="mt-2 inline-block font-semibold text-amber-900 underline"
            >
              Buka Proses untuk {paket.kode}
            </Link>
          </Alert>
        )}
      </div>

      {paket && paket.tanggal_kemas && (
        <div className="area-cetak">
          {SALINAN.map((salinan) => (
            <article className="lembar-putaran" key={salinan} aria-label={`Lembar putaran ${salinan}`}>
              <KopCetak />
              <h1 className="judul-cetak">LEMBAR PUTARAN INSTRUMEN CSSD</h1>
              <p className="mb-2 text-center text-[9pt]">
                Salinan: <strong>{salinan}</strong>
              </p>

              <div className="mb-1 flex items-start justify-between gap-4">
                <div className="meta-cetak flex-1">
                  <div className="baris">
                    <span className="label">Kode putaran</span>
                    <span className="nilai font-mono font-bold">: {paket.kode}</span>
                  </div>
                  <div className="baris">
                    <span className="label">Set alat</span>
                    <span className="nilai">
                      : {paket.set_alat?.nama || '—'}
                      {paket.set_alat?.kode ? ` (${paket.set_alat.kode})` : ''}
                    </span>
                  </div>
                  <div className="baris">
                    <span className="label">Batch</span>
                    <span className="nilai">: {paket.batch?.kode || '—'}</span>
                  </div>
                  <div className="baris">
                    <span className="label">Kemasan</span>
                    <span className="nilai">: {paket.kemasan ? labelKemasan(paket.kemasan) : '—'}</span>
                  </div>
                  <div className="baris">
                    <span className="label">Tanggal kemas</span>
                    <span className="nilai">: {formatTanggal(paket.tanggal_kemas)}</span>
                  </div>
                  <div className="baris">
                    <span className="label">Tanggal steril</span>
                    <span className="nilai">
                      : {paket.tanggal_steril ? formatTanggal(paket.tanggal_steril) : '—'}
                    </span>
                  </div>
                  <div className="baris">
                    <span className="label">Berlaku sampai</span>
                    <span className="nilai">
                      : {paket.berlaku_sampai ? formatTanggal(paket.berlaku_sampai) : '—'}
                    </span>
                  </div>
                  <div className="baris">
                    <span className="label">Ruangan pengguna</span>
                    <span className="nilai">: {paket.ruangan?.nama || '—'}</span>
                  </div>
                </div>
                <div className="shrink-0 text-center">
                  <QrKode teks={paket.kode} ukuran={72} alt={`QR ${paket.kode}`} />
                  <p className="mt-0.5 font-mono text-[7pt] font-bold">{paket.kode}</p>
                </div>
              </div>

              <table className="tabel-cetak">
                <thead>
                  <tr>
                    <th className="w-[5%]">No</th>
                    <th className="w-[22%]">Tahap</th>
                    <th className="w-[17%]">Tanggal / Jam</th>
                    <th className="w-[17%]">Petugas</th>
                    <th>Checklist &amp; Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {TAHAP_LEMBAR_CETAK.map((kode, idx) => {
                    const e = petaTahap[kode]
                    return (
                      <tr key={kode}>
                        <td className="tengah">{idx + 1}</td>
                        <td>{labelTahap(kode)}</td>
                        <td>{e ? formatTanggalWaktu(e.waktu) : '—'}</td>
                        <td>{e?.petugas?.nama || '—'}</td>
                        <td>{keteranganTahap(e)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              <div className="mt-2 space-y-1 text-[9.5pt]">
                <div className="flex gap-1.5">
                  <span className="w-[54mm] shrink-0 font-bold">Tanggal pengambilan unit</span>
                  <span className="min-w-0 break-words">
                    :{' '}
                    {pengambilan
                      ? formatTanggalWaktu(pengambilan.waktu)
                      : '................................................'}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <span className="w-[54mm] shrink-0 font-bold">Tanggal pengembalian</span>
                  <span className="min-w-0 break-words">
                    :{' '}
                    {pengembalian
                      ? formatTanggalWaktu(pengembalian.waktu)
                      : '................................................'}
                  </span>
                </div>
              </div>

              <h2 className="mb-1 mt-3 text-[10pt] font-bold">Catatan Downtime (No. DT-)</h2>
              <table className="tabel-cetak">
                <thead>
                  <tr>
                    <th className="w-[5%]">No</th>
                    <th className="w-[16%]">Kode</th>
                    <th className="w-[17%]">Mulai</th>
                    <th className="w-[17%]">Selesai</th>
                    <th className="w-[12%]">Durasi</th>
                    <th className="w-[16%]">Penyebab</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {downtime.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="kosong">
                        Tidak ada downtime pada siklus ini.
                      </td>
                    </tr>
                  ) : (
                    downtime.map((d, idx) => (
                      <tr key={d.id}>
                        <td className="tengah">{idx + 1}</td>
                        <td className="font-mono">{d.kode}</td>
                        <td>{formatTanggalWaktu(d.mulai)}</td>
                        <td>{d.selesai ? formatTanggalWaktu(d.selesai) : '—'}</td>
                        <td className="tengah">
                          {formatDurasi(durasiMenit(d.mulai, d.selesai || new Date()))}
                        </td>
                        <td>{labelPenyebab(d.penyebab)}</td>
                        <td>{d.catatan || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="ttd-cetak">
                <div className="kolom">
                  <p>Petugas CSSD</p>
                  <div className="ruang" />
                  <p className="nama">{namaPetugasCssd || '\u00a0'}</p>
                </div>
                <div className="kolom">
                  <p>Petugas Unit Pengguna</p>
                  <div className="ruang" />
                  <p className="nama">{namaPetugasUnit || '\u00a0'}</p>
                </div>
              </div>

              <div className="footer-cetak">
                <span>
                  {paket.kode} · Salinan {salinan}
                </span>
                <span>Dicetak {tercetak} · CSSD Tracing RSUD Aji Muhammad Idris</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * ==========================================================================
 * Cetak Label QR — stiker 70×38 mm untuk kemasan luar
 * --------------------------------------------------------------------------
 * Hanya tersedia setelah tahap Pengemasan (tanggal_kemas terisi).
 * Setiap siklus (termasuk kemas ulang) mencetak label baru.
 * ==========================================================================
 */
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import QrKode from '../components/QrKode.jsx'
import { ambilPutaranById } from '../services/cssdService.js'
import { formatTanggal } from '../utils/format.js'
import { pesanGalat } from '../utils/galat.js'
import { labelKemasan } from '../utils/tahap.js'
import { Alert, Button, IkonChevronKanan, LayarMemuat } from '../components/ui/index.js'

export default function CetakLabel() {
  const { id } = useParams()
  const [paket, setPaket] = useState(null)
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState(null)

  useEffect(() => {
    let aktif = true
    setMemuat(true)
    setGalat(null)
    ambilPutaranById(id)
      .then((data) => {
        if (aktif) setPaket(data)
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
  }, [id])

  const kembali = (
    <Link
      to="/papan"
      className="inline-flex min-h-[44px] items-center gap-1 rounded-kontrol px-2 text-sm font-semibold text-aksen-700 hover:bg-aksen-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
    >
      <IkonChevronKanan className="h-4 w-4 rotate-180" />
      Kembali ke Papan Status
    </Link>
  )

  if (memuat) return <LayarMemuat pesan="Memuat data label…" />

  return (
    <div className="min-h-[100dvh] bg-slate-100">
      <div className="tanpa-cetak mx-auto w-full max-w-3xl px-3 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {kembali}
          <div className="flex flex-wrap gap-2">
            {paket?.tanggal_kemas && (
              <Link
                to={`/cetak/putaran/${paket.id}`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
              >
                Lembar putaran
              </Link>
            )}
            <Button onClick={() => window.print()} disabled={!paket?.tanggal_kemas}>
              Cetak Label
            </Button>
          </div>
        </div>

        <h1 className="mt-4 text-xl font-extrabold tracking-tight text-slate-900">Cetak Label QR</h1>
        <p className="mt-1 text-sm text-slate-500">
          Ukuran stiker 70 × 38 mm, ditempel pada kemasan luar. Cetak ulang setiap siklus baru.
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
          <Alert variant="peringatan" title="Label belum dapat dicetak" className="mt-4">
            <p>
              Putaran <strong className="font-mono">{paket.kode}</strong> belum melewati tahap
              Pengemasan. Selesaikan pengemasan terlebih dahulu agar label QR memiliki tanggal kemas.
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
          <div className="label-stiker">
            <div className="flex h-full items-center gap-2">
              <div className="shrink-0">
                <QrKode teks={paket.kode} ukuran={96} alt={`QR ${paket.kode}`} />
              </div>
              <div className="min-w-0 flex-1 leading-[1.28] text-black">
                <p className="text-[6pt] font-extrabold uppercase tracking-wide">
                  RSUD Aji Muhammad Idris &middot; CSSD
                </p>
                <p className="mt-0.5 break-all font-mono text-[9pt] font-extrabold">{paket.kode}</p>
                <p className="break-words text-[8pt] font-bold leading-tight">
                  {paket.set_alat?.nama || '—'}
                </p>
                <p className="mt-0.5 text-[7pt]">
                  Kemasan: {paket.kemasan ? labelKemasan(paket.kemasan) : '—'}
                </p>
                <p className="text-[7pt]">Kemas: {formatTanggal(paket.tanggal_kemas)}</p>
                <p className="text-[7pt]">
                  Steril: {paket.tanggal_steril ? formatTanggal(paket.tanggal_steril) : '—'}
                </p>
                <p className="text-[7pt] font-bold">
                  Berlaku s.d.: {paket.berlaku_sampai ? formatTanggal(paket.berlaku_sampai) : '—'}
                </p>
                <p className="break-all text-[7pt]">Batch: {paket.batch?.kode || '—'}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

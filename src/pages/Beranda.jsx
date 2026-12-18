/**
 * ==========================================================================
 * Beranda — ringkasan keadaan sesuai peran
 * --------------------------------------------------------------------------
 * CSSD/Admin : ringkasan putaran, batch, downtime, aksi cepat
 * Unit       : set yang sedang berada di ruangan + aksi buka/kembalikan
 * ==========================================================================
 */
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePetugas } from '../context/PetugasContext.jsx'
import { ambilBatchBerjalan, ambilDowntime, ambilPutaranPapan } from '../services/cssdService.js'
import { formatTanggalPanjang, formatTanggalWaktu } from '../utils/format.js'
import { pesanGalat } from '../utils/galat.js'
import { sudahKedaluwarsa } from '../utils/putaran.js'
import { labelTahap } from '../utils/tahap.js'
import {
  Alert,
  Badge,
  Button,
  IkonBatch,
  IkonChevronKanan,
  IkonDowntime,
  IkonKelola,
  IkonLaporan,
  IkonPapan,
  IkonScan,
  KeadaanKosong,
  LayarMemuat,
} from '../components/ui/index.js'

function salam() {
  const jam = new Date().getHours()
  if (jam < 11) return 'Selamat pagi'
  if (jam < 15) return 'Selamat siang'
  if (jam < 18) return 'Selamat sore'
  return 'Selamat malam'
}

function KartuAngka({ label, nilai, keterangan, nada = 'netral' }) {
  const warna = {
    netral: 'text-slate-900',
    aksen: 'text-aksen-700',
    proses: 'text-aksen-700',
    bahaya: 'text-red-700',
    peringatan: 'text-amber-800',
    selesai: 'text-green-700',
  }[nada]
  return (
    <div className="kartu px-4 py-3.5">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className={`angka mt-1 text-2xl font-extrabold ${warna}`}>{nilai}</p>
      {keterangan && <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{keterangan}</p>}
    </div>
  )
}

function TautanAksi({ ke, judul, keterangan, Ikon }) {
  return (
    <Link
      to={ke}
      className="kartu group flex min-h-[64px] items-center gap-3 px-4 py-3 transition-colors hover:border-aksen-200 hover:bg-aksen-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-kontrol bg-aksen-50 text-aksen-700 group-hover:bg-aksen-100">
        <Ikon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-800">{judul}</span>
        <span className="block truncate text-xs text-slate-500">{keterangan}</span>
      </span>
      <IkonChevronKanan className="h-4 w-4 shrink-0 text-slate-400" />
    </Link>
  )
}

function badgeTahap(pack) {
  if (pack.perlu_diperiksa) return { variant: 'bahaya', label: 'Perlu diperiksa' }
  if (pack.aktif && sudahKedaluwarsa(pack)) return { variant: 'peringatan', label: 'Kedaluwarsa' }
  if (!pack.aktif) return { variant: 'netral', label: labelTahap(pack.tahap_sekarang) }
  if (pack.tahap_sekarang === 'sterilized' || pack.tahap_sekarang === 'stored') {
    return { variant: 'selesai', label: labelTahap(pack.tahap_sekarang) }
  }
  return { variant: 'proses', label: labelTahap(pack.tahap_sekarang) }
}

export default function Beranda() {
  const { profil, apakahStafCssd } = useAuth()
  const { petugas, daftarPetugas } = usePetugas()
  const [data, setData] = useState(null)
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState(null)

  const muat = useCallback(async () => {
    setMemuat(true)
    setGalat(null)
    try {
      if (apakahStafCssd) {
        const [papan, batch, downtime] = await Promise.all([
          ambilPutaranPapan(),
          ambilBatchBerjalan(),
          ambilDowntime(),
        ])
        setData({ papan, batch, downtime })
      } else {
        const papan = await ambilPutaranPapan()
        setData({ papan, batch: [], downtime: [] })
      }
    } catch (err) {
      setGalat(pesanGalat(err))
    } finally {
      setMemuat(false)
    }
  }, [apakahStafCssd])

  useEffect(() => {
    muat()
  }, [muat])

  if (memuat && !data) return <LayarMemuat pesan="Memuat beranda…" />

  const papan = data?.papan || []
  const aktif = papan.filter((p) => p.aktif)
  const perlu = papan.filter((p) => p.perlu_diperiksa)
  const kedaluwarsa = aktif.filter((p) => sudahKedaluwarsa(p))
  const batchBerjalan = data?.batch || []
  const downtimeTerbuka = (data?.downtime || []).find((d) => !d.selesai) || null

  const unitDibuka = aktif.filter((p) => p.tahap_sekarang === 'distributed')
  const unitDikembalikan = aktif.filter((p) => p.tahap_sekarang === 'opened')
  const daftarTerbaru = papan.slice(0, 8)

  const namaRuangan = profil?.ruangan_nama || (profil?.role === 'admin' ? 'Admin IT' : '—')

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-semibold text-slate-500">
          {formatTanggalPanjang(new Date())}
        </p>
        <h1 className="mt-0.5 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
          {salam()}, {profil?.nama || 'Petugas'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {apakahStafCssd ? 'Ringkasan operasional Instalasi CSSD' : `Ringkasan set di ${namaRuangan}`}
        </p>
      </header>

      {galat && (
        <Alert variant="bahaya" title="Data beranda gagal dimuat">
          <p>{galat}</p>
          <Button variant="sekunder" size="sm" className="mt-2" onClick={muat}>
            Coba lagi
          </Button>
        </Alert>
      )}

      {!petugas && daftarPetugas.length === 0 && (
        <Alert variant="peringatan" title="Belum ada petugas aktif">
          {apakahStafCssd ? (
            <>
              Tambahkan nama petugas CSSD di menu{' '}
              <Link to="/kelola?tab=petugas" className="font-semibold underline">
                Kelola → Petugas
              </Link>{' '}
              sebelum memproses set.
            </>
          ) : (
            'Hubungi petugas CSSD untuk mendaftarkan nama petugas ruangan Anda.'
          )}
        </Alert>
      )}

      {apakahStafCssd && perlu.length > 0 && (
        <Alert variant="peringatan" title={`${perlu.length} putaran perlu diperiksa`}>
          <p>Indikator kimia gagal atau ada temuan yang belum ditindaklanjuti.</p>
          <Link
            to="/papan?perlu=1"
            className="mt-1 inline-block text-sm font-semibold text-amber-900 underline"
          >
            Buka papan status
          </Link>
        </Alert>
      )}

      {apakahStafCssd && kedaluwarsa.length > 0 && (
        <Alert variant="peringatan" title={`${kedaluwarsa.length} set aktif sudah lewat masa berlaku`}>
          <p>Segera tarik set dari peredaran dan lakukan sterilisasi ulang.</p>
        </Alert>
      )}

      {apakahStafCssd ? (
        <>
          <section aria-label="Ringkasan CSSD" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KartuAngka label="Putaran aktif" nilai={aktif.length} nada="aksen" keterangan="Sedang diproses" />
            <KartuAngka
              label="Perlu diperiksa"
              nilai={perlu.length}
              nada={perlu.length > 0 ? 'bahaya' : 'netral'}
              keterangan="Temuan / indikator gagal"
            />
            <KartuAngka
              label="Batch berjalan"
              nilai={batchBerjalan.length}
              nada={batchBerjalan.length > 0 ? 'proses' : 'netral'}
              keterangan={batchBerjalan[0]?.kode || 'Belum ada batch'}
            />
            <KartuAngka
              label="Downtime terbuka"
              nilai={downtimeTerbuka ? 1 : 0}
              nada={downtimeTerbuka ? 'peringatan' : 'netral'}
              keterangan={downtimeTerbuka ? downtimeTerbuka.kode : 'Tidak ada gangguan'}
            />
          </section>

          <section aria-labelledby="aksi-cepat">
            <h2 id="aksi-cepat" className="mb-2 text-sm font-bold text-slate-700">
              Aksi cepat
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <TautanAksi
                ke="/proses?aksi=terima"
                judul="Terima set baru"
                keterangan="Mulai putaran & cetak kode"
                Ikon={IkonScan}
              />
              <TautanAksi
                ke="/proses"
                judul="Scan & proses tahap"
                keterangan="QR label atau kode manual"
                Ikon={IkonPapan}
              />
              <TautanAksi
                ke="/papan"
                judul="Papan status"
                keterangan="Semua putaran & temuan"
                Ikon={IkonPapan}
              />
              <TautanAksi
                ke="/batch"
                judul={batchBerjalan.length > 0 ? 'Batch sterilisasi' : 'Mulai batch'}
                keterangan={
                  batchBerjalan.length > 0
                    ? `${batchBerjalan[0].kode} sedang berjalan`
                    : 'Tutup batch setelah selesai'
                }
                Ikon={IkonBatch}
              />
              <TautanAksi
                ke="/downtime"
                judul="Catat downtime"
                keterangan="Waktu henti operasional"
                Ikon={IkonDowntime}
              />
              <TautanAksi
                ke="/laporan"
                judul="Laporan"
                keterangan="Harian · mingguan · bulanan"
                Ikon={IkonLaporan}
              />
            </div>
          </section>
        </>
      ) : (
        <>
          <section aria-label="Ringkasan unit" className="grid grid-cols-3 gap-3">
            <KartuAngka label="Set di unit" nilai={aktif.length} nada="aksen" />
            <KartuAngka
              label="Siap dibuka"
              nilai={unitDibuka.length}
              nada={unitDibuka.length > 0 ? 'proses' : 'netral'}
            />
            <KartuAngka
              label="Siap dikembalikan"
              nilai={unitDikembalikan.length}
              nada={unitDikembalikan.length > 0 ? 'peringatan' : 'netral'}
            />
          </section>

          <section aria-labelledby="aksi-unit">
            <h2 id="aksi-unit" className="mb-2 text-sm font-bold text-slate-700">
              Aksi cepat
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <TautanAksi
                ke="/proses"
                judul="Buka / kembalikan set"
                keterangan="Scan QR label set yang diterima"
                Ikon={IkonScan}
              />
              <TautanAksi
                ke="/papan"
                judul="Papan status"
                keterangan="Set yang sedang di ruangan Anda"
                Ikon={IkonPapan}
              />
            </div>
          </section>
        </>
      )}

      <section aria-labelledby="daftar-terbaru" className="kartu overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <h2 id="daftar-terbaru" className="text-sm font-bold text-slate-800">
            Putaran terbaru
          </h2>
          <Link
            to="/papan"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-kontrol px-2 text-xs font-semibold text-aksen-700 hover:bg-aksen-50"
          >
            Lihat semua
            <IkonChevronKanan className="h-3.5 w-3.5" />
          </Link>
        </div>

        {daftarTerbaru.length === 0 ? (
          <KeadaanKosong
            judul="Belum ada putaran"
            pesan={
              apakahStafCssd
                ? 'Mulai dengan menerima set kotor dari unit.'
                : 'Belum ada set steril yang dikirim ke ruangan Anda.'
            }
            aksi={
              apakahStafCssd ? (
                <Link
                  to="/proses?aksi=terima"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol bg-aksen px-4 py-2.5 text-sm font-semibold text-white hover:bg-aksen-600"
                >
                  Terima set baru
                </Link>
              ) : null
            }
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {daftarTerbaru.map((pack) => {
              const badge = badgeTahap(pack)
              return (
                <li key={pack.id}>
                  <Link
                    to={`/papan?putaran=${pack.id}`}
                    className="flex min-h-[56px] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aksen"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-[13px] font-bold text-slate-800">
                        {pack.kode}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {pack.set_alat?.nama || '—'} · diperbarui {formatTanggalWaktu(pack.diperbarui_pada)}
                      </p>
                    </div>
                    <Badge variant={badge.variant} dot>
                      {badge.label}
                    </Badge>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {!apakahStafCssd && (
        <p className="flex items-center gap-1.5 text-xs text-slate-400">
          <IkonKelola className="h-3.5 w-3.5" />
          Butuh bantuan? Hubungi petugas CSSD.
        </p>
      )}
    </div>
  )
}

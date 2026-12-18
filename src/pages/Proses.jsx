/**
 * ==========================================================================
 * Proses — terima set baru, cari putaran (scan QR / manual), dan catat
 * tahap berikutnya sesuai alur 10 tahap.
 * --------------------------------------------------------------------------
 * CSSD/Admin : semua tahap + terima set baru
 * Unit       : hanya membuka (opened) & mengembalikan (returned) set milik
 *              ruangannya (dibatasi juga oleh RLS & RPC).
 * ==========================================================================
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePetugas } from '../context/PetugasContext.jsx'
import DaftarRiwayat from '../components/DaftarRiwayat.jsx'
import ScanKamera from '../components/ScanKamera.jsx'
import {
  ambilBatchBerjalan,
  ambilIsiSet,
  ambilPutaranById,
  ambilPutaranPapan,
  ambilRiwayatPutaran,
  ambilRuangan,
  ambilSetAktif,
  cariPutaran,
  mulaiPutaran,
  prosesTahap,
  unggahFotoTemuan,
} from '../services/cssdService.js'
import { formatTanggal, formatTanggalWaktu, normalisasiKodeScan } from '../utils/format.js'
import { pesanGalat } from '../utils/galat.js'
import { sudahKedaluwarsa, tahapBerikutPutaran } from '../utils/putaran.js'
import { KEMASAN, labelKemasan, labelTahapPanjang } from '../utils/tahap.js'
import {
  Alert,
  Badge,
  Button,
  Field,
  IkonCentang,
  IkonKamera,
  IkonScan,
  Input,
  KeadaanKosong,
  Modal,
  Select,
  Spinner,
  Textarea,
} from '../components/ui/index.js'

const SEMUA_TRUE = (isi) => Object.fromEntries((isi || []).map((i) => [i.nama_alat, true]))

function Info({ label, nilai }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 break-words text-[13px] text-slate-700">{nilai}</dd>
    </div>
  )
}

function LencanaTahap({ pack }) {
  if (!pack.aktif) return <Badge variant="netral">Siklus selesai</Badge>
  if (pack.perlu_diperiksa) return <Badge variant="bahaya" dot>Perlu diperiksa</Badge>
  if (sudahKedaluwarsa(pack)) return <Badge variant="peringatan" dot>Kedaluwarsa</Badge>
  return <Badge variant="proses" dot>{labelTahapPanjang(pack.tahap_sekarang)}</Badge>
}

export default function Proses() {
  const { apakahStafCssd } = useAuth()
  const { petugas, daftarPetugas, bukaPemilih } = usePetugas()
  const [searchParams, setSearchParams] = useSearchParams()
  const mode = searchParams.get('aksi') === 'terima' && apakahStafCssd ? 'terima' : 'proses'
  const kodeParam = searchParams.get('kode') || ''

  const detailRef = useRef(null)

  const [paket, setPaket] = useState(null)
  const [isiSet, setIsiSet] = useState([])
  const [riwayat, setRiwayat] = useState([])
  const [memuatPaket, setMemuatPaket] = useState(false)
  const [galatCari, setGalatCari] = useState(null)
  const [kodeCari, setKodeCari] = useState(kodeParam)
  const [scanTerbuka, setScanTerbuka] = useState(false)

  const [daftarAktif, setDaftarAktif] = useState([])
  const [memuatDaftar, setMemuatDaftar] = useState(true)
  const [sets, setSets] = useState([])
  const [memuatSets, setMemuatSets] = useState(true)
  const [ruanganUnit, setRuanganUnit] = useState([])
  const [batchBerjalan, setBatchBerjalan] = useState([])
  const [galatMuatan, setGalatMuatan] = useState(null)

  // Form terima set baru
  const [setId, setSetId] = useState('')
  const [checklistTerima, setChecklistTerima] = useState({})
  const [kirimTerima, setKirimTerima] = useState(false)
  const [galatTerima, setGalatTerima] = useState(null)

  // Form proses tahap
  const [checklist, setChecklist] = useState({})
  const [kemasan, setKemasan] = useState('pouch')
  const [batchId, setBatchId] = useState('')
  const [indikator, setIndikator] = useState('')
  const [masaBerlaku, setMasaBerlaku] = useState('7')
  const [ruanganId, setRuanganId] = useState('')
  const [adaTemuan, setAdaTemuan] = useState(false)
  const [catatan, setCatatan] = useState('')
  const [namaAlatRusak, setNamaAlatRusak] = useState('')
  const [fileFoto, setFileFoto] = useState(null)
  const [kirimProses, setKirimProses] = useState(false)
  const [galatProses, setGalatProses] = useState(null)

  const [pesanSukses, setPesanSukses] = useState(null)
  const [peringatanProses, setPeringatanProses] = useState(null)

  const muatDaftarAktif = useCallback(async () => {
    setMemuatDaftar(true)
    try {
      const semua = await ambilPutaranPapan()
      const aktif = semua.filter((p) => p.aktif)
      setDaftarAktif(
        apakahStafCssd
          ? aktif
          : aktif.filter((p) => p.tahap_sekarang === 'distributed' || p.tahap_sekarang === 'opened'),
      )
      setGalatMuatan(null)
    } catch (err) {
      setGalatMuatan(pesanGalat(err))
    } finally {
      setMemuatDaftar(false)
    }
  }, [apakahStafCssd])

  const pilihPaket = useCallback(async (data) => {
    if (!data) return
    setMemuatPaket(true)
    setPaket(data)
    setGalatCari(null)
    setGalatProses(null)
    setGalatTerima(null)
    setPeringatanProses(null)
    setPesanSukses(null)
    setKodeCari(data.kode)
    setKemasan(data.kemasan || 'pouch')
    setAdaTemuan(false)
    setCatatan('')
    setNamaAlatRusak('')
    setFileFoto(null)
    setIndikator('')
    setMasaBerlaku('7')
    setRuanganId(data.ruangan_id ? String(data.ruangan_id) : '')
    try {
      const [isi, log] = await Promise.all([
        ambilIsiSet(data.set_id),
        ambilRiwayatPutaran(data.id),
      ])
      setIsiSet(isi)
      setRiwayat(log)
      setChecklist(SEMUA_TRUE(isi))
    } catch (err) {
      setGalatProses(pesanGalat(err))
    } finally {
      setMemuatPaket(false)
      if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1279px)').matches) {
        window.setTimeout(() => {
          detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 60)
      }
    }
  }, [])

  const cariKode = useCallback(
    async (teks) => {
      const kode = normalisasiKodeScan(teks)
      if (!kode) {
        setGalatCari('Masukkan kode putaran terlebih dahulu.')
        return
      }
      setMemuatPaket(true)
      setGalatCari(null)
      try {
        const data = await cariPutaran(kode)
        if (!data) {
          setPaket(null)
          setIsiSet([])
          setRiwayat([])
          setGalatCari(`Putaran ${kode} tidak ditemukan atau bukan untuk ruangan Anda.`)
          return
        }
        await pilihPaket(data)
      } catch (err) {
        setGalatCari(pesanGalat(err))
      } finally {
        setMemuatPaket(false)
      }
    },
    [pilihPaket],
  )

  // Muat master pendukung
  useEffect(() => {
    muatDaftarAktif()
    if (apakahStafCssd) {
      Promise.all([ambilSetAktif(), ambilRuangan(), ambilBatchBerjalan()])
        .then(([dataSet, dataRuangan, dataBatch]) => {
          setSets(dataSet)
          setRuanganUnit(dataRuangan.filter((r) => r.jenis === 'unit' && r.aktif))
          setBatchBerjalan(dataBatch)
        })
        .catch((err) => setGalatMuatan(pesanGalat(err)))
        .finally(() => setMemuatSets(false))
    } else {
      setMemuatSets(false)
    }
  }, [apakahStafCssd, muatDaftarAktif])

  // Putaran dari tautan (?kode=PKT-...)
  useEffect(() => {
    if (!kodeParam) return
    setKodeCari(kodeParam)
    cariKode(kodeParam)
  }, [kodeParam, cariKode])

  // Default batch berjalan saat tahap sterilisasi
  useEffect(() => {
    if (!paket) return
    if (paket.batch_id) {
      setBatchId(String(paket.batch_id))
    } else if (batchBerjalan.length > 0) {
      setBatchId((lama) =>
        batchBerjalan.some((b) => String(b.id) === lama) ? lama : String(batchBerjalan[0].id),
      )
    }
  }, [paket, batchBerjalan])

  const tahap = useMemo(() => (paket ? tahapBerikutPutaran(paket) : null), [paket])
  const kemasUlang = Boolean(
    paket &&
      tahap?.kode === 'packaging' &&
      paket.tahap_sekarang === 'packaging' &&
      paket.indikator_lulus === false,
  )

  const setTerpilih = useMemo(
    () => sets.find((s) => String(s.id) === String(setId)) || null,
    [sets, setId],
  )

  function gantiMode(baru) {
    setGalatCari(null)
    setSearchParams(baru === 'terima' ? { aksi: 'terima' } : {}, { replace: true })
  }

  function pilihSetTerima(event) {
    const id = event.target.value
    setSetId(id)
    const s = sets.find((x) => String(x.id) === String(id))
    setChecklistTerima(SEMUA_TRUE(s?.isi_set))
    setGalatTerima(null)
  }

  async function tanganiTerima(event) {
    event.preventDefault()
    setGalatTerima(null)
    setPesanSukses(null)
    if (!petugas) {
      setGalatTerima('Pilih petugas terlebih dahulu agar penerimaan tercatat atas nama Anda.')
      bukaPemilih()
      return
    }
    if (!setTerpilih) {
      setGalatTerima('Pilih set alat terlebih dahulu.')
      return
    }
    if (!setTerpilih.isi_set?.length) {
      setGalatTerima('Set ini belum memiliki isi alat. Lengkapi di menu Kelola → Set alat.')
      return
    }
    const cek = Object.fromEntries(
      setTerpilih.isi_set.map((i) => [i.nama_alat, Boolean(checklistTerima[i.nama_alat] ?? true)]),
    )
    setKirimTerima(true)
    try {
      const hasil = await mulaiPutaran({
        set_id: setTerpilih.id,
        petugas_id: petugas.id,
        checklist: cek,
      })
      const baru = await ambilPutaranById(hasil.putaran_id)
      setSetId('')
      setChecklistTerima({})
      await pilihPaket(baru)
      setPesanSukses(hasil.pesan)
      await muatDaftarAktif()
      setSearchParams({}, { replace: true })
    } catch (err) {
      setGalatTerima(pesanGalat(err))
    } finally {
      setKirimTerima(false)
    }
  }

  async function tanganiProses(event) {
    event.preventDefault()
    setGalatProses(null)
    setPeringatanProses(null)
    setPesanSukses(null)
    if (!paket || !tahap) return
    if (!petugas) {
      setGalatProses('Pilih petugas terlebih dahulu agar catatan tercatat atas nama Anda.')
      bukaPemilih()
      return
    }
    if (isiSet.length === 0) {
      setGalatProses('Set ini belum memiliki isi alat. Lengkapi di menu Kelola → Set alat.')
      return
    }
    if (tahap.kode === 'packaging' && !KEMASAN.some((k) => k.nilai === kemasan)) {
      setGalatProses('Jenis kemasan wajib dipilih.')
      return
    }
    if (tahap.kode === 'sterilized') {
      if (!batchId) {
        setGalatProses('Batch sterilisasi wajib dipilih.')
        return
      }
      if (!indikator) {
        setGalatProses('Hasil indikator kimia wajib dipilih (lulus / gagal).')
        return
      }
      if (indikator === 'lulus') {
        const hari = Number(masaBerlaku)
        if (!Number.isInteger(hari) || hari < 1 || hari > 365) {
          setGalatProses('Masa berlaku harus bilangan bulat 1 sampai 365 hari.')
          return
        }
      }
    }
    if (tahap.kode === 'distributed' && !ruanganId) {
      setGalatProses('Ruangan tujuan wajib dipilih.')
      return
    }
    const temuanBerlaku = ['opened', 'returned', 'sorting'].includes(tahap.kode)
    if (adaTemuan && temuanBerlaku && !catatan.trim()) {
      setGalatProses('Catatan temuan wajib diisi bila ada temuan.')
      return
    }

    const cek = Object.fromEntries(
      isiSet.map((i) => [i.nama_alat, Boolean(checklist[i.nama_alat] ?? true)]),
    )

    setKirimProses(true)
    try {
      let fotoPath = null
      if (fileFoto && apakahStafCssd) {
        fotoPath = await unggahFotoTemuan(paket.id, fileFoto)
      }
      const hasil = await prosesTahap({
        putaran_id: paket.id,
        tahap: tahap.kode,
        petugas_id: petugas.id,
        checklist: cek,
        kemasan: tahap.kode === 'packaging' ? kemasan : null,
        batch_id: tahap.kode === 'sterilized' ? Number(batchId) : null,
        indikator_lulus: tahap.kode === 'sterilized' ? indikator === 'lulus' : null,
        masa_berlaku_hari: indikator === 'lulus' ? Number(masaBerlaku) : 7,
        ruangan_id: tahap.kode === 'distributed' ? Number(ruanganId) : null,
        ada_temuan: adaTemuan,
        catatan: catatan.trim() || null,
        foto_path: fotoPath,
        nama_alat_rusak:
          tahap.kode === 'sorting' && adaTemuan ? namaAlatRusak.trim() || null : null,
      })
      const baru = await ambilPutaranById(paket.id)
      await pilihPaket(baru)
      if (hasil.gagal_indikator) {
        setPeringatanProses(hasil.pesan)
      } else {
        setPesanSukses(hasil.pesan)
      }
      await muatDaftarAktif()
      if (apakahStafCssd) {
        try {
          setBatchBerjalan(await ambilBatchBerjalan())
        } catch {
          /* daftar batch diperbarui saat halaman dibuka lagi */
        }
      }
    } catch (err) {
      setGalatProses(pesanGalat(err))
    } finally {
      setKirimProses(false)
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
          Proses Sterilisasi
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {apakahStafCssd
            ? 'Catat setiap tahap alur set alat, dari penerimaan hingga sterilisasi dan distribusi.'
            : 'Scan QR label untuk mencatat set dibuka dan dikembalikan ke CSSD.'}
        </p>
      </header>

      {apakahStafCssd && (
        <div
          role="tablist"
          aria-label="Mode proses"
          className="inline-flex w-full gap-1 rounded-kontrol border border-slate-200 bg-white p-1 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'proses'}
            onClick={() => gantiMode('proses')}
            className={`min-h-[44px] flex-1 rounded-kontrol px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen sm:flex-none ${
              mode === 'proses' ? 'bg-aksen text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Proses Tahap
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'terima'}
            onClick={() => gantiMode('terima')}
            className={`min-h-[44px] flex-1 rounded-kontrol px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen sm:flex-none ${
              mode === 'terima' ? 'bg-aksen text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Terima Set Baru
          </button>
        </div>
      )}

      {mode === 'terima' && apakahStafCssd ? (
        <section className="kartu mx-auto max-w-2xl">
          <form onSubmit={tanganiTerima} className="space-y-4 p-4 sm:p-5" noValidate>
            <div>
              <h2 className="text-base font-bold text-slate-900">Terima Set Kotor</h2>
              <p className="mt-0.5 text-[13px] leading-relaxed text-slate-500">
                Pilih set alat, periksa kelengkapan alat, lalu catat penerimaan. Kode putaran dan QR
                dibuat otomatis untuk siklus ini.
              </p>
            </div>

            {galatMuatan && <Alert variant="bahaya">{galatMuatan}</Alert>}
            {galatTerima && (
              <Alert variant="bahaya" title="Gagal mencatat penerimaan">
                {galatTerima}
              </Alert>
            )}

            {memuatSets ? (
              <div className="flex justify-center py-6">
                <Spinner label="Memuat daftar set alat…" />
              </div>
            ) : sets.length === 0 ? (
              <Alert variant="peringatan" title="Belum ada set alat aktif">
                Tambahkan set alat beserta isi alatnya di menu{' '}
                <Link to="/kelola?tab=set" className="font-semibold underline">
                  Kelola → Set alat
                </Link>{' '}
                sebelum menerima set.
              </Alert>
            ) : (
              <>
                <Field
                  label="Set alat"
                  htmlFor="setId"
                  wajib
                  hint="Daftar checklist diambil dari master isi set."
                >
                  <Select id="setId" value={setId} onChange={pilihSetTerima} required>
                    <option value="">— Pilih set alat —</option>
                    {sets.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama} ({s.kode}) · {(s.isi_set || []).length} item
                      </option>
                    ))}
                  </Select>
                </Field>

                {setTerpilih && setTerpilih.isi_set.length === 0 && (
                  <Alert variant="peringatan" title="Isi set belum lengkap">
                    Set <strong>{setTerpilih.nama}</strong> belum memiliki daftar alat. Lengkapi
                    di{' '}
                    <Link to="/kelola?tab=set" className="font-semibold underline">
                      Kelola → Set alat
                    </Link>
                    .
                  </Alert>
                )}

                {setTerpilih && setTerpilih.isi_set.length > 0 && (
                  <fieldset>
                    <legend className="text-[13px] font-semibold text-slate-700">
                      Checklist penerimaan{' '}
                      <span className="font-normal text-slate-500">
                        ({setTerpilih.isi_set.length} item · semua tercentang)
                      </span>
                    </legend>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Hilangkan centang bila ada alat yang tidak sesuai saat diterima.
                    </p>
                    <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                      {setTerpilih.isi_set.map((item) => {
                        const dicentang = checklistTerima[item.nama_alat] !== false
                        return (
                          <label
                            key={item.id}
                            className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-kontrol border px-3 py-2 text-sm ${
                              dicentang
                                ? 'border-slate-200 bg-white text-slate-700'
                                : 'border-amber-300 bg-amber-50 text-amber-900'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={dicentang}
                              onChange={(e) =>
                                setChecklistTerima((lama) => ({
                                  ...lama,
                                  [item.nama_alat]: e.target.checked,
                                }))
                              }
                              className="h-[18px] w-[18px] shrink-0 accent-aksen"
                            />
                            <span className="min-w-0 flex-1 break-words">{item.nama_alat}</span>
                            <span className="shrink-0 text-xs text-slate-500">×{item.jumlah}</span>
                          </label>
                        )
                      })}
                    </div>
                  </fieldset>
                )}
              </>
            )}

            {!petugas && (
              <Alert variant="peringatan" title="Petugas belum dipilih">
                <p>Pilih nama petugas yang sedang bertugas sebelum mencatat penerimaan.</p>
                {daftarPetugas.length > 0 ? (
                  <Button variant="sekunder" size="sm" className="mt-2" onClick={bukaPemilih}>
                    Pilih petugas
                  </Button>
                ) : (
                  <p className="mt-1 text-xs">
                    Belum ada petugas terdaftar.{' '}
                    <Link to="/kelola?tab=petugas" className="font-semibold underline">
                      Tambahkan di Kelola → Petugas
                    </Link>
                    .
                  </p>
                )}
              </Alert>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full sm:w-auto"
              memuat={kirimTerima}
              disabled={
                !petugas ||
                !setTerpilih ||
                (setTerpilih.isi_set || []).length === 0 ||
                memuatSets
              }
            >
              Catat Penerimaan
            </Button>
          </form>
        </section>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)] xl:items-start">
          <section className="order-1 kartu p-4 sm:p-5 xl:col-start-1 xl:row-start-1">
            <h2 className="text-base font-bold text-slate-900">Cari putaran</h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-slate-500">
              Scan QR pada kemasan atau masukkan kode putaran secara manual.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                cariKode(kodeCari)
              }}
              className="mt-3 space-y-2"
            >
              <label htmlFor="kodeCari" className="sr-only">
                Kode putaran
              </label>
              <Input
                id="kodeCari"
                value={kodeCari}
                onChange={(e) => setKodeCari(e.target.value)}
                placeholder="PKT-261218-00001"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="font-mono"
              />
              <div className="flex gap-2">
                <Button
                  type="submit"
                  className="flex-1"
                  memuat={memuatPaket && !scanTerbuka}
                  disabled={memuatPaket}
                >
                  Cari
                </Button>
                <Button
                  variant="sekunder"
                  className="flex-1"
                  onClick={() => setScanTerbuka(true)}
                  disabled={memuatPaket}
                >
                  <IkonScan className="h-4 w-4" />
                  Scan QR
                </Button>
              </div>
            </form>
            {galatCari && (
              <Alert variant="bahaya" className="mt-3">
                {galatCari}
              </Alert>
            )}
          </section>

          <div
            ref={detailRef}
            className="order-2 scroll-mt-20 xl:order-none xl:col-start-2 xl:row-span-2 xl:row-start-1"
          >
            {paket ? (
              <section className="kartu overflow-hidden" aria-labelledby="judul-paket">
                <div className="border-b border-slate-200 px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Kode putaran
                      </p>
                      <h2
                        id="judul-paket"
                        className="break-all font-mono text-lg font-extrabold text-slate-900"
                      >
                        {paket.kode}
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {paket.set_alat?.nama || '—'}{' '}
                        <span className="text-slate-400">· {paket.set_alat?.kode}</span>
                      </p>
                    </div>
                    <LencanaTahap pack={paket} />
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
                    <Info label="Kemasan" nilai={paket.kemasan ? labelKemasan(paket.kemasan) : '—'} />
                    <Info label="Batch" nilai={paket.batch?.kode || '—'} />
                    <Info
                      label="Tanggal kemas"
                      nilai={paket.tanggal_kemas ? formatTanggalWaktu(paket.tanggal_kemas) : '—'}
                    />
                    <Info
                      label="Tanggal steril"
                      nilai={paket.tanggal_steril ? formatTanggalWaktu(paket.tanggal_steril) : '—'}
                    />
                    <Info
                      label="Berlaku sampai"
                      nilai={paket.berlaku_sampai ? formatTanggal(paket.berlaku_sampai) : '—'}
                    />
                    <Info label="Tujuan" nilai={paket.ruangan?.nama || '—'} />
                  </dl>

                  {apakahStafCssd && paket.tanggal_kemas && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        to={`/cetak/label/${paket.id}`}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
                      >
                        Cetak label QR
                      </Link>
                      <Link
                        to={`/cetak/putaran/${paket.id}`}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
                      >
                        Cetak lembar putaran
                      </Link>
                    </div>
                  )}
                </div>

                <div className="space-y-4 px-4 py-4 sm:px-5">
                  {paket.perlu_diperiksa && (
                    <Alert variant="peringatan" title="Perlu diperiksa">
                      <p>
                        {paket.catatan_periksa ||
                          'Putaran ini ditandai perlu diperiksa oleh petugas CSSD.'}
                      </p>
                    </Alert>
                  )}

                  {paket.aktif && sudahKedaluwarsa(paket) && (
                    <Alert variant="peringatan" title="Masa berlaku sudah lewat">
                      Set ini melewati tanggal berlaku ({formatTanggal(paket.berlaku_sampai)}).
                      Segera tarik dari peredaran dan sterilisasi ulang.
                    </Alert>
                  )}

                  {pesanSukses && (
                    <Alert variant="sukses" title="Tercatat">
                      {pesanSukses}
                    </Alert>
                  )}

                  {peringatanProses && (
                    <Alert variant="peringatan" title="Indikator kimia gagal">
                      {peringatanProses}
                    </Alert>
                  )}

                  {galatProses && (
                    <Alert variant="bahaya" title="Gagal menyimpan">
                      {galatProses}
                    </Alert>
                  )}

                  {!paket.aktif ? (
                    <Alert variant="info" title="Siklus selesai">
                      Set sudah dikembalikan ke CSSD. Untuk memulai siklus baru, gunakan menu{' '}
                      <strong>Terima Set Baru</strong>.
                    </Alert>
                  ) : !tahap ? (
                    <Alert variant="info">Putaran sudah berada di tahap terakhir.</Alert>
                  ) : memuatPaket && isiSet.length === 0 ? (
                    <div className="flex justify-center py-6">
                      <Spinner label="Memuat checklist…" />
                    </div>
                  ) : (
                    <form onSubmit={tanganiProses} className="space-y-4" noValidate>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-800">
                          Tahap berikutnya: {kemasUlang ? 'Kemas Ulang' : labelTahapPanjang(tahap.kode)}
                        </h3>
                        <Badge variant={kemasUlang || tahap.kode === 'sterilized' ? 'peringatan' : 'proses'}>
                          Langkah {tahap.urutan} / 10
                        </Badge>
                      </div>

                      {kemasUlang && (
                        <Alert variant="peringatan" title="Wajib kemas ulang">
                          Indikator kimia sebelumnya gagal. Ganti kemasan dan indikator kimia baru,
                          lalu catat pengemasan ulang. Label QR perlu dicetak ulang.
                        </Alert>
                      )}

                      {isiSet.length === 0 ? (
                        <Alert variant="peringatan" title="Isi set belum lengkap">
                          Set ini belum memiliki daftar alat. Lengkapi di{' '}
                          <Link to="/kelola?tab=set" className="font-semibold underline">
                            Kelola → Set alat
                          </Link>{' '}
                          sebelum memproses tahap.
                        </Alert>
                      ) : (
                        <fieldset>
                          <legend className="text-[13px] font-semibold text-slate-700">
                            Checklist alat{' '}
                            <span className="font-normal text-slate-500">
                              ({isiSet.length} item · semua tercentang)
                            </span>
                          </legend>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Hilangkan centang bila ada item yang tidak sesuai pada tahap ini.
                          </p>
                          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                            {isiSet.map((item) => {
                              const dicentang = checklist[item.nama_alat] !== false
                              return (
                                <label
                                  key={item.id}
                                  className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-kontrol border px-3 py-2 text-sm ${
                                    dicentang
                                      ? 'border-slate-200 bg-white text-slate-700'
                                      : 'border-amber-300 bg-amber-50 text-amber-900'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={dicentang}
                                    onChange={(e) =>
                                      setChecklist((lama) => ({
                                        ...lama,
                                        [item.nama_alat]: e.target.checked,
                                      }))
                                    }
                                    className="h-[18px] w-[18px] shrink-0 accent-aksen"
                                  />
                                  <span className="min-w-0 flex-1 break-words">{item.nama_alat}</span>
                                  <span className="shrink-0 text-xs text-slate-500">
                                    ×{item.jumlah}
                                  </span>
                                </label>
                              )
                            })}
                          </div>
                        </fieldset>
                      )}

                      {tahap.kode === 'packaging' && (
                        <Field
                          label="Jenis kemasan"
                          htmlFor="kemasan"
                          wajib
                          hint="Kemasan menentukan cara sterilisasi dan masa simpan set."
                        >
                          <Select
                            id="kemasan"
                            value={kemasan}
                            onChange={(e) => setKemasan(e.target.value)}
                            required
                          >
                            {KEMASAN.map((k) => (
                              <option key={k.nilai} value={k.nilai}>
                                {k.label}
                              </option>
                            ))}
                          </Select>
                        </Field>
                      )}

                      {tahap.kode === 'sterilized' && (
                        <div className="space-y-4 rounded-kontrol border border-slate-200 bg-slate-50/70 p-3.5">
                          <Field label="Batch sterilisasi" htmlFor="batchId" wajib>
                            {batchBerjalan.length === 0 ? (
                              <Alert variant="peringatan" title="Belum ada batch berjalan">
                                Mulai batch di menu{' '}
                                <Link to="/batch" className="font-semibold underline">
                                  Batch
                                </Link>{' '}
                                terlebih dahulu.
                              </Alert>
                            ) : (
                              <Select
                                id="batchId"
                                value={batchId}
                                onChange={(e) => setBatchId(e.target.value)}
                                required
                              >
                                <option value="">— Pilih batch —</option>
                                {batchBerjalan.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.kode} · {b.mesin}
                                  </option>
                                ))}
                              </Select>
                            )}
                          </Field>

                          <fieldset>
                            <legend className="text-[13px] font-semibold text-slate-700">
                              Hasil indikator kimia <span className="text-red-600">*</span>
                            </legend>
                            <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                              {[
                                {
                                  nilai: 'lulus',
                                  judul: 'Lulus',
                                  ket: 'Warna indikator berubah sesuai standar',
                                },
                                {
                                  nilai: 'gagal',
                                  judul: 'Gagal',
                                  ket: 'Warna tidak berubah / kemasan bocor',
                                },
                              ].map((pilihan) => (
                                <label
                                  key={pilihan.nilai}
                                  className={`flex min-h-[56px] cursor-pointer items-start gap-2.5 rounded-kontrol border px-3 py-2.5 ${
                                    indikator === pilihan.nilai
                                      ? pilihan.nilai === 'gagal'
                                        ? 'border-red-300 bg-red-50'
                                        : 'border-aksen-300 bg-aksen-50'
                                      : 'border-slate-200 bg-white hover:bg-slate-50'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name="indikator"
                                    value={pilihan.nilai}
                                    checked={indikator === pilihan.nilai}
                                    onChange={() => setIndikator(pilihan.nilai)}
                                    className="mt-1 h-4 w-4 shrink-0 accent-aksen"
                                  />
                                  <span className="min-w-0">
                                    <span className="block text-sm font-semibold text-slate-800">
                                      {pilihan.judul}
                                    </span>
                                    <span className="block text-xs leading-snug text-slate-500">
                                      {pilihan.ket}
                                    </span>
                                  </span>
                                </label>
                              ))}
                            </div>
                          </fieldset>

                          {indikator === 'gagal' && (
                            <Alert variant="peringatan">
                              Set tetap di tahap pengemasan dan wajib dikemas ulang dengan indikator
                              baru, lalu disterilisasi ulang.
                            </Alert>
                          )}

                          {indikator === 'lulus' && (
                            <Field
                              label="Masa berlaku (hari)"
                              htmlFor="masaBerlaku"
                              wajib
                              hint="Isi 1–365 hari. Tanggal berlaku dihitung dari waktu sterilisasi."
                            >
                              <Input
                                id="masaBerlaku"
                                type="number"
                                inputMode="numeric"
                                min="1"
                                max="365"
                                step="1"
                                value={masaBerlaku}
                                onChange={(e) => setMasaBerlaku(e.target.value)}
                                required
                              />
                            </Field>
                          )}
                        </div>
                      )}

                      {tahap.kode === 'distributed' && (
                        <Field label="Ruangan tujuan" htmlFor="ruanganId" wajib>
                          {ruanganUnit.length === 0 ? (
                            <Alert variant="peringatan">
                              Belum ada ruangan unit pelayanan yang aktif.
                            </Alert>
                          ) : (
                            <Select
                              id="ruanganId"
                              value={ruanganId}
                              onChange={(e) => setRuanganId(e.target.value)}
                              required
                            >
                              <option value="">— Pilih unit pelayanan —</option>
                              {ruanganUnit.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.nama}
                                </option>
                              ))}
                            </Select>
                          )}
                        </Field>
                      )}

                      {['opened', 'returned', 'sorting'].includes(tahap.kode) && (
                        <div className="rounded-kontrol border border-slate-200 p-3.5">
                          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={adaTemuan}
                              onChange={(e) => setAdaTemuan(e.target.checked)}
                              className="h-[18px] w-[18px] shrink-0 accent-aksen"
                            />
                            <span className="text-sm font-semibold text-slate-700">
                              {tahap.kode === 'sorting'
                                ? 'Ada alat rusak / tidak sesuai'
                                : 'Ada temuan (tidak lengkap / rusak)'}
                            </span>
                          </label>

                          {adaTemuan && (
                            <div className="mt-2 space-y-3">
                              {tahap.kode === 'sorting' && (
                                <>
                                  <Field label="Nama alat rusak" htmlFor="namaAlatRusak">
                                    <Input
                                      id="namaAlatRusak"
                                      value={namaAlatRusak}
                                      onChange={(e) => setNamaAlatRusak(e.target.value)}
                                      placeholder="mis. Gunting"
                                    />
                                  </Field>
                                  {apakahStafCssd && (
                                    <Field
                                      label="Foto alat rusak"
                                      htmlFor="fotoTemuan"
                                      hint="Ambil dari kamera HP; foto dikompres otomatis sebelum diunggah."
                                    >
                                      <div className="flex items-center gap-2">
                                        <IkonKamera className="h-5 w-5 shrink-0 text-slate-400" />
                                        <input
                                          id="fotoTemuan"
                                          type="file"
                                          accept="image/*"
                                          capture="environment"
                                          onChange={(e) => setFileFoto(e.target.files?.[0] || null)}
                                          className="block w-full text-sm text-slate-600 file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-kontrol file:border-0 file:bg-aksen-50 file:px-3 file:text-sm file:font-semibold file:text-aksen-700 hover:file:bg-aksen-100"
                                        />
                                      </div>
                                      {fileFoto && (
                                        <p className="mt-1 text-xs text-slate-500">
                                          Terpilih: {fileFoto.name}
                                        </p>
                                      )}
                                    </Field>
                                  )}
                                </>
                              )}
                              {tahap.kode !== 'sorting' && (
                                <p className="text-xs leading-relaxed text-slate-500">
                                  Tuliskan temuan pada kolom catatan di bawah. Petugas CSSD akan
                                  menindaklanjuti.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      <Field
                        label={
                          adaTemuan && ['opened', 'returned', 'sorting'].includes(tahap.kode)
                            ? 'Catatan temuan (wajib)'
                            : 'Catatan (opsional)'
                        }
                        htmlFor="catatan"
                        hint="Tuliskan kondisi alat, temuan, atau hal penting lain pada tahap ini."
                      >
                        <Textarea
                          id="catatan"
                          rows={2}
                          value={catatan}
                          onChange={(e) => setCatatan(e.target.value)}
                          placeholder={
                            adaTemuan && tahap.kode === 'sorting'
                              ? 'mis. Gunting rusak, langsung diganti dengan stok baru'
                              : 'mis. Kemasan pouch baru, indikator kimia berubah warna'
                          }
                        />
                      </Field>

                      {!petugas && (
                        <Alert variant="peringatan" title="Petugas belum dipilih">
                          <p>
                            Pilih nama petugas yang sedang bertugas agar catatan tercatat atas nama
                            yang benar.
                          </p>
                          {daftarPetugas.length > 0 ? (
                            <Button
                              variant="sekunder"
                              size="sm"
                              className="mt-2"
                              onClick={bukaPemilih}
                            >
                              Pilih petugas
                            </Button>
                          ) : (
                            <p className="mt-1 text-xs">
                              Belum ada petugas terdaftar.{' '}
                              {apakahStafCssd ? (
                                <Link
                                  to="/kelola?tab=petugas"
                                  className="font-semibold underline"
                                >
                                  Tambahkan di Kelola → Petugas
                                </Link>
                              ) : (
                                'Hubungi petugas CSSD.'
                              )}
                            </p>
                          )}
                        </Alert>
                      )}

                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Button
                          type="submit"
                          size="lg"
                          memuat={kirimProses}
                          disabled={!petugas || isiSet.length === 0 || memuatPaket}
                          className="w-full sm:w-auto"
                        >
                          <IkonCentang className="h-4 w-4" />
                          {kemasUlang
                            ? 'Catat Kemas Ulang'
                            : `Catat ${labelTahapPanjang(tahap.kode)}`}
                        </Button>
                        <p className="text-xs text-slate-500">
                          Tercatat atas nama{' '}
                          <strong className="text-slate-700">{petugas?.nama || '—'}</strong>
                        </p>
                      </div>
                    </form>
                  )}

                  <details className="rounded-kontrol border border-slate-200">
                    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-kontrol px-3.5 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen">
                      <span>Riwayat tahap ({riwayat.length})</span>
                      <span className="text-xs font-normal text-slate-400">buka / tutup</span>
                    </summary>
                    <div className="border-t border-slate-200">
                      <DaftarRiwayat riwayat={riwayat} />
                    </div>
                  </details>
                </div>
              </section>
            ) : (
              <div className="kartu hidden p-6 text-center xl:block">
                <p className="text-sm text-slate-500">
                  Pilih putaran dari daftar atau scan QR untuk mulai memproses tahap.
                </p>
              </div>
            )}
          </div>

          <section className="order-3 kartu overflow-hidden xl:order-none xl:col-start-1 xl:row-start-2">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
              <h2 className="text-sm font-bold text-slate-800">
                Putaran aktif <span className="font-normal text-slate-500">({daftarAktif.length})</span>
              </h2>
              <Button variant="hantu" size="sm" onClick={muatDaftarAktif} memuat={memuatDaftar}>
                Muat ulang
              </Button>
            </div>

            {galatMuatan && (
              <Alert variant="bahaya" className="m-3">
                {galatMuatan}
              </Alert>
            )}

            {memuatDaftar && daftarAktif.length === 0 ? (
              <div className="flex justify-center py-6">
                <Spinner label="Memuat daftar…" />
              </div>
            ) : daftarAktif.length === 0 ? (
              <KeadaanKosong
                judul="Tidak ada putaran aktif"
                pesan={
                  apakahStafCssd
                    ? 'Mulai dari tab Terima Set Baru untuk membuat kode putaran baru.'
                    : 'Belum ada set steril yang dikirim ke ruangan Anda.'
                }
                aksi={
                  apakahStafCssd ? (
                    <Button variant="sekunder" onClick={() => gantiMode('terima')}>
                      Terima Set Baru
                    </Button>
                  ) : null
                }
              />
            ) : (
              <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                {daftarAktif.map((p) => {
                  const terpilih = paket?.id === p.id
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => pilihPaket(p)}
                        aria-pressed={terpilih}
                        className={`flex min-h-[56px] w-full items-center gap-2.5 px-4 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aksen ${
                          terpilih ? 'bg-aksen-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-mono text-[13px] font-bold text-slate-800">
                            {p.kode}
                          </span>
                          <span className="block truncate text-xs text-slate-500">
                            {p.set_alat?.nama || '—'} · {formatTanggal(p.diperbarui_pada)}
                          </span>
                        </span>
                        <span className="shrink-0">
                          {p.perlu_diperiksa ? (
                            <Badge variant="bahaya" dot>Perlu diperiksa</Badge>
                          ) : sudahKedaluwarsa(p) ? (
                            <Badge variant="peringatan" dot>Kedaluwarsa</Badge>
                          ) : (
                            <Badge variant="proses" dot>
                              {labelTahapPanjang(p.tahap_sekarang)}
                            </Badge>
                          )}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      <Modal
        terbuka={scanTerbuka}
        onTutup={() => setScanTerbuka(false)}
        judul="Scan QR Label"
        lebar="max-w-md"
      >
        {scanTerbuka && (
          <ScanKamera
            onHasil={(teks) => {
              setScanTerbuka(false)
              const kode = normalisasiKodeScan(teks)
              setKodeCari(kode)
              cariKode(kode)
            }}
          />
        )}
      </Modal>
    </div>
  )
}

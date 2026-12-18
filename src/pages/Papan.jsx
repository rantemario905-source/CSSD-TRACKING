/**
 * ==========================================================================
 * Papan Status — daftar seluruh putaran aktif & yang ditandai perlu diperiksa
 * --------------------------------------------------------------------------
 * Filter lewat URL: ?tahap=…&perlu=1&q=… dan detail ?putaran=<id>.
 * Unit hanya melihat putaran milik ruangannya (dibatasi RLS).
 * ==========================================================================
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePetugas } from '../context/PetugasContext.jsx'
import DaftarRiwayat from '../components/DaftarRiwayat.jsx'
import {
  ambilFotoPutaran,
  ambilPutaranById,
  ambilPutaranPapan,
  ambilRiwayatPutaran,
  ambilUrlFoto,
  selesaikanPemeriksaan,
} from '../services/cssdService.js'
import { formatTanggal, formatTanggalWaktu } from '../utils/format.js'
import { pesanGalat } from '../utils/galat.js'
import { sudahKedaluwarsa } from '../utils/putaran.js'
import {
  DAFTAR_TAHAP,
  labelKemasan,
  labelTahap,
  labelTahapPanjang,
} from '../utils/tahap.js'
import {
  Alert,
  Badge,
  Button,
  Field,
  IkonCari,
  IkonKamera,
  Input,
  KeadaanKosong,
  Modal,
  Spinner,
  Textarea,
} from '../components/ui/index.js'

function statusPaket(p) {
  if (p.perlu_diperiksa) return { variant: 'bahaya', label: 'Perlu diperiksa', dot: true }
  if (!p.aktif) return { variant: 'netral', label: 'Siklus selesai', dot: false }
  if (sudahKedaluwarsa(p)) return { variant: 'peringatan', label: 'Kedaluwarsa', dot: true }
  return { variant: 'proses', label: labelTahapPanjang(p.tahap_sekarang), dot: true }
}

function Info({ label, nilai }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 break-words text-[13px] text-slate-700">{nilai}</dd>
    </div>
  )
}

export default function Papan() {
  const { apakahStafCssd } = useAuth()
  const { petugas, bukaPemilih } = usePetugas()
  const [searchParams, setSearchParams] = useSearchParams()

  const tahapFilter = searchParams.get('tahap') || ''
  const perluFilter = searchParams.get('perlu') === '1'
  const q = searchParams.get('q') || ''
  const putaranId = searchParams.get('putaran') || ''

  const [papan, setPapan] = useState([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState(null)
  const [kata, setKata] = useState(q)

  const [detail, setDetail] = useState(null)
  const [riwayat, setRiwayat] = useState([])
  const [foto, setFoto] = useState([])
  const [memuatDetail, setMemuatDetail] = useState(false)
  const [galatDetail, setGalatDetail] = useState(null)
  const [versiDetail, setVersiDetail] = useState(0)

  const [catatanPeriksa, setCatatanPeriksa] = useState('')
  const [kirimPeriksa, setKirimPeriksa] = useState(false)
  const [galatPeriksa, setGalatPeriksa] = useState(null)
  const [pesanPeriksa, setPesanPeriksa] = useState(null)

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

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      setPapan(await ambilPutaranPapan())
      setGalat(null)
    } catch (err) {
      setGalat(pesanGalat(err))
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    muat()
  }, [muat])

  useEffect(() => {
    setKata(q)
  }, [q])

  // Detail putaran (modal)
  useEffect(() => {
    if (!putaranId) {
      setDetail(null)
      setRiwayat([])
      setFoto([])
      setGalatDetail(null)
      setMemuatDetail(false)
      return undefined
    }
    let aktif = true
    setMemuatDetail(true)
    setGalatDetail(null)
    setGalatPeriksa(null)
    setPesanPeriksa(null)
    setCatatanPeriksa('')

    ;(async () => {
      try {
        const data = await ambilPutaranById(putaranId)
        if (!aktif) return
        if (!data) {
          setDetail(null)
          setRiwayat([])
          setFoto([])
          setGalatDetail('Putaran tidak ditemukan atau bukan milik ruangan Anda.')
          return
        }
        setDetail(data)
        const [log, daftarFoto] = await Promise.all([
          ambilRiwayatPutaran(data.id),
          apakahStafCssd ? ambilFotoPutaran(data.id).catch(() => []) : Promise.resolve([]),
        ])
        if (!aktif) return
        setRiwayat(log)
        const berUrl = []
        for (const f of daftarFoto) {
          let url = ''
          try {
            url = await ambilUrlFoto(f.path)
          } catch {
            url = ''
          }
          berUrl.push({ ...f, url })
        }
        if (aktif) setFoto(berUrl)
      } catch (err) {
        if (aktif) setGalatDetail(pesanGalat(err))
      } finally {
        if (aktif) setMemuatDetail(false)
      }
    })()

    return () => {
      aktif = false
    }
  }, [putaranId, versiDetail, apakahStafCssd])

  const jumlahTahap = useMemo(() => {
    const hitung = {}
    for (const p of papan) hitung[p.tahap_sekarang] = (hitung[p.tahap_sekarang] || 0) + 1
    return hitung
  }, [papan])

  const jumlahPerlu = useMemo(() => papan.filter((p) => p.perlu_diperiksa).length, [papan])

  const tersaring = useMemo(() => {
    const cari = q.trim().toLowerCase()
    return papan.filter((p) => {
      if (tahapFilter && p.tahap_sekarang !== tahapFilter) return false
      if (perluFilter && !p.perlu_diperiksa) return false
      if (cari) {
        const teks = `${p.kode} ${p.set_alat?.nama || ''} ${p.ruangan?.nama || ''}`.toLowerCase()
        if (!teks.includes(cari)) return false
      }
      return true
    })
  }, [papan, tahapFilter, perluFilter, q])

  function tutupDetail() {
    ubahParam({ putaran: '' })
  }

  async function selesaikanPeriksa(event) {
    event.preventDefault()
    setGalatPeriksa(null)
    setPesanPeriksa(null)
    if (!petugas) {
      setGalatPeriksa('Pilih petugas terlebih dahulu agar pemeriksaan tercatat atas nama Anda.')
      bukaPemilih()
      return
    }
    setKirimPeriksa(true)
    try {
      const hasil = await selesaikanPemeriksaan({
        putaran_id: detail.id,
        petugas_id: petugas.id,
        catatan: catatanPeriksa.trim() || null,
      })
      setPesanPeriksa(hasil.pesan)
      setVersiDetail((v) => v + 1)
      muat()
    } catch (err) {
      setGalatPeriksa(pesanGalat(err))
    } finally {
      setKirimPeriksa(false)
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Papan Status
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {apakahStafCssd
              ? 'Pantau posisi setiap putaran set alat dan tindak lanjuti temuan.'
              : 'Daftar set steril milik ruangan Anda beserta status tahapnya.'}
          </p>
        </div>
        <Button variant="sekunder" size="sm" onClick={muat} memuat={memuat}>
          Muat ulang
        </Button>
      </header>

      {galat && (
        <Alert variant="bahaya" title="Data papan gagal dimuat">
          {galat}
        </Alert>
      )}

      <section className="kartu space-y-3 p-3 sm:p-4" aria-label="Filter papan status">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter tahap">
          <button
            type="button"
            onClick={() => ubahParam({ tahap: '' })}
            aria-pressed={!tahapFilter}
            className={`inline-flex min-h-[44px] items-center rounded-kontrol border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen ${
              !tahapFilter
                ? 'border-aksen bg-aksen text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Semua ({papan.length})
          </button>
          {DAFTAR_TAHAP.map((t) => {
            const aktif = tahapFilter === t.kode
            return (
              <button
                key={t.kode}
                type="button"
                onClick={() => ubahParam({ tahap: aktif ? '' : t.kode })}
                aria-pressed={aktif}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-kontrol border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen ${
                  aktif
                    ? 'border-aksen bg-aksen text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {labelTahap(t.kode)}
                <span className={aktif ? 'text-white/80' : 'text-slate-400'}>
                  ({jumlahTahap[t.kode] || 0})
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              ubahParam({ q: kata.trim() })
            }}
            className="flex flex-1 gap-2"
            role="search"
          >
            <div className="relative min-w-0 flex-1">
              <IkonCari className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={kata}
                onChange={(e) => setKata(e.target.value)}
                placeholder="Cari kode putaran, set, atau ruangan"
                aria-label="Cari putaran"
                autoComplete="off"
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="sekunder">
              Cari
            </Button>
          </form>
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={perluFilter}
              onChange={(e) => ubahParam({ perlu: e.target.checked ? '1' : '' })}
              className="h-[18px] w-[18px] accent-aksen"
            />
            Hanya perlu diperiksa
            {jumlahPerlu > 0 && (
              <span className="rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-bold text-red-700">
                {jumlahPerlu}
              </span>
            )}
          </label>
        </div>
      </section>

      <section className="kartu overflow-hidden">
        {memuat && papan.length === 0 ? (
          <div className="flex justify-center py-10">
            <Spinner label="Memuat papan status…" />
          </div>
        ) : tersaring.length === 0 ? (
          <KeadaanKosong
            judul={papan.length === 0 ? 'Belum ada putaran' : 'Tidak ada putaran yang cocok'}
            pesan={
              papan.length === 0
                ? apakahStafCssd
                  ? 'Terima set kotor untuk memulai putaran baru.'
                  : 'Belum ada set steril yang dikirim ke ruangan Anda.'
                : 'Ubah filter tahap, hapus kata pencarian, atau matikan centang perlu diperiksa.'
            }
            aksi={
              papan.length === 0 && apakahStafCssd ? (
                <Link
                  to="/proses?aksi=terima"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol bg-aksen px-4 py-2.5 text-sm font-semibold text-white hover:bg-aksen-600"
                >
                  Terima Set Baru
                </Link>
              ) : null
            }
          />
        ) : (
          <>
            <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500">
              Menampilkan <strong className="text-slate-700">{tersaring.length}</strong> putaran
            </p>

            {/* Desktop: tabel */}
            <div className="hidden overflow-x-auto md:block">
              <table className="tabel-data">
                <thead>
                  <tr>
                    <th>Kode putaran</th>
                    <th>Set alat</th>
                    <th>Tahap sekarang</th>
                    <th>Kemasan</th>
                    <th>Batch</th>
                    <th>Ruangan</th>
                    <th>Diperbarui</th>
                    <th>Status</th>
                    <th>
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tersaring.map((p) => {
                    const st = statusPaket(p)
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap font-mono text-[13px] font-bold text-slate-800">
                          {p.kode}
                        </td>
                        <td className="min-w-[140px]">{p.set_alat?.nama || '—'}</td>
                        <td className="whitespace-nowrap">{labelTahap(p.tahap_sekarang)}</td>
                        <td className="whitespace-nowrap">
                          {p.kemasan ? labelKemasan(p.kemasan) : '—'}
                        </td>
                        <td className="whitespace-nowrap font-mono text-xs">
                          {p.batch?.kode || '—'}
                        </td>
                        <td className="whitespace-nowrap">{p.ruangan?.nama || '—'}</td>
                        <td className="angka whitespace-nowrap text-xs text-slate-500">
                          {formatTanggalWaktu(p.diperbarui_pada)}
                        </td>
                        <td>
                          <Badge variant={st.variant} dot={st.dot}>
                            {st.label}
                          </Badge>
                        </td>
                        <td>
                          <Button
                            variant="hantu"
                            size="sm"
                            onClick={() => ubahParam({ putaran: p.id })}
                          >
                            Detail
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile: kartu */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {tersaring.map((p) => {
                const st = statusPaket(p)
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => ubahParam({ putaran: p.id })}
                      className="flex min-h-[64px] w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aksen"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-[13px] font-bold text-slate-800">
                          {p.kode}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-slate-600">
                          {p.set_alat?.nama || '—'}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">
                          {labelTahap(p.tahap_sekarang)}
                          {p.kemasan ? ` · ${labelKemasan(p.kemasan)}` : ''}
                          {p.ruangan?.nama ? ` · ${p.ruangan.nama}` : ''}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-400">
                          Diperbarui {formatTanggalWaktu(p.diperbarui_pada)}
                        </span>
                      </span>
                      <span className="shrink-0 pt-0.5">
                        <Badge variant={st.variant} dot={st.dot}>
                          {st.label}
                        </Badge>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>

      <Modal terbuka={Boolean(putaranId)} onTutup={tutupDetail} judul="Detail Putaran" lebar="max-w-2xl">
        {memuatDetail && !detail ? (
          <div className="flex justify-center py-8">
            <Spinner label="Memuat detail putaran…" />
          </div>
        ) : galatDetail ? (
          <Alert variant="bahaya" title="Detail gagal dimuat">
            {galatDetail}
          </Alert>
        ) : detail ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Kode putaran
                </p>
                <p className="break-all font-mono text-lg font-extrabold text-slate-900">
                  {detail.kode}
                </p>
                <p className="text-sm text-slate-600">
                  {detail.set_alat?.nama || '—'}{' '}
                  <span className="text-slate-400">· {detail.set_alat?.kode}</span>
                </p>
              </div>
              {(() => {
                const st = statusPaket(detail)
                return (
                  <Badge variant={st.variant} dot={st.dot}>
                    {st.label}
                  </Badge>
                )
              })()}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-kontrol border border-slate-200 bg-slate-50/60 p-3.5 sm:grid-cols-3">
              <Info label="Tahap sekarang" nilai={labelTahapPanjang(detail.tahap_sekarang)} />
              <Info label="Kemasan" nilai={detail.kemasan ? labelKemasan(detail.kemasan) : '—'} />
              <Info label="Batch" nilai={detail.batch?.kode || '—'} />
              <Info
                label="Tanggal kemas"
                nilai={detail.tanggal_kemas ? formatTanggalWaktu(detail.tanggal_kemas) : '—'}
              />
              <Info
                label="Tanggal steril"
                nilai={detail.tanggal_steril ? formatTanggalWaktu(detail.tanggal_steril) : '—'}
              />
              <Info
                label="Berlaku sampai"
                nilai={detail.berlaku_sampai ? formatTanggal(detail.berlaku_sampai) : '—'}
              />
              <Info label="Ruangan tujuan" nilai={detail.ruangan?.nama || '—'} />
              <Info
                label="Indikator kimia"
                nilai={
                  detail.indikator_lulus === true
                    ? 'Lulus'
                    : detail.indikator_lulus === false
                      ? 'Gagal'
                      : 'Belum diperiksa'
                }
              />
              <Info
                label="Petugas pemeriksa"
                nilai={
                  detail.diperiksa_pada
                    ? `Diperiksa ${formatTanggalWaktu(detail.diperiksa_pada)}`
                    : '—'
                }
              />
            </dl>

            {detail.aktif && sudahKedaluwarsa(detail) && (
              <Alert variant="peringatan" title="Masa berlaku sudah lewat">
                Set melewati tanggal berlaku ({formatTanggal(detail.berlaku_sampai)}). Tarik dari
                peredaran lalu sterilisasi ulang.
              </Alert>
            )}

            {detail.catatan_periksa && (
              <Alert
                variant={detail.perlu_diperiksa ? 'bahaya' : 'info'}
                title={detail.perlu_diperiksa ? 'Catatan temuan' : 'Catatan pemeriksaan'}
              >
                {detail.catatan_periksa}
              </Alert>
            )}

            {foto.length > 0 && (
              <section aria-labelledby="foto-temuan">
                <h3
                  id="foto-temuan"
                  className="flex items-center gap-1.5 text-[13px] font-bold text-slate-700"
                >
                  <IkonKamera className="h-4 w-4 text-slate-400" />
                  Foto temuan ({foto.length})
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {foto.map((f) => (
                    <figure
                      key={f.id}
                      className="overflow-hidden rounded-kontrol border border-slate-200 bg-slate-50"
                    >
                      {f.url ? (
                        <a href={f.url} target="_blank" rel="noopener noreferrer" aria-label="Buka foto ukuran penuh">
                          <img
                            src={f.url}
                            alt={f.nama_alat ? `Foto temuan: ${f.nama_alat}` : 'Foto temuan'}
                            loading="lazy"
                            className="aspect-[4/3] w-full object-cover"
                          />
                        </a>
                      ) : (
                        <div className="flex aspect-[4/3] items-center justify-center text-xs text-slate-400">
                          Foto tidak tersedia
                        </div>
                      )}
                      <figcaption className="px-2 py-1.5 text-[11px] leading-snug text-slate-600">
                        <span className="block font-semibold text-slate-700">
                          {f.nama_alat || 'Temuan'}
                        </span>
                        {formatTanggalWaktu(f.dibuat_pada)}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}

            {apakahStafCssd && detail.perlu_diperiksa && (
              <form
                onSubmit={selesaikanPeriksa}
                className="space-y-3 rounded-kontrol border border-amber-200 bg-amber-50/50 p-3.5"
                noValidate
              >
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Selesaikan pemeriksaan temuan</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                    Tandai temuan sudah ditindaklanjuti. Catatan sebelumnya tetap tersimpan.
                  </p>
                </div>
                {pesanPeriksa && <Alert variant="sukses">{pesanPeriksa}</Alert>}
                {galatPeriksa && <Alert variant="bahaya">{galatPeriksa}</Alert>}
                <Field label="Catatan tindak lanjut (opsional)" htmlFor="catatanPeriksa">
                  <Textarea
                    id="catatanPeriksa"
                    rows={2}
                    value={catatanPeriksa}
                    onChange={(e) => setCatatanPeriksa(e.target.value)}
                    placeholder="mis. Alat sudah diganti & set sudah disterilisasi ulang"
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" memuat={kirimPeriksa} disabled={!petugas}>
                    Selesaikan Pemeriksaan
                  </Button>
                  <p className="text-xs text-slate-500">
                    {petugas ? (
                      <>
                        Atas nama <strong className="text-slate-700">{petugas.nama}</strong>
                      </>
                    ) : (
                      <>
                        Petugas belum dipilih.{' '}
                        <button type="button" onClick={bukaPemilih} className="font-semibold text-aksen underline">
                          Pilih petugas
                        </button>
                      </>
                    )}
                  </p>
                </div>
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              {detail.aktif && (
                <Link
                  to={`/proses?kode=${encodeURIComponent(detail.kode)}`}
                  onClick={tutupDetail}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol bg-aksen px-4 py-2.5 text-sm font-semibold text-white hover:bg-aksen-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen focus-visible:ring-offset-2"
                >
                  Proses Tahap Berikutnya
                </Link>
              )}
              {apakahStafCssd && detail.tanggal_kemas && (
                <>
                  <Link
                    to={`/cetak/label/${detail.id}`}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
                  >
                    Cetak label QR
                  </Link>
                  <Link
                    to={`/cetak/putaran/${detail.id}`}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
                  >
                    Cetak lembar putaran
                  </Link>
                </>
              )}
            </div>

            <section aria-labelledby="riwayat-tahap">
              <h3 id="riwayat-tahap" className="mb-1.5 text-[13px] font-bold text-slate-700">
                Riwayat tahap ({riwayat.length})
              </h3>
              <div className="overflow-hidden rounded-kontrol border border-slate-200">
                {memuatDetail ? (
                  <div className="flex justify-center py-5">
                    <Spinner label="Memuat riwayat…" />
                  </div>
                ) : (
                  <DaftarRiwayat riwayat={riwayat} />
                )}
              </div>
            </section>
          </div>
        ) : (
          <div className="flex justify-center py-8">
            <Spinner label="Memuat detail putaran…" />
          </div>
        )}
      </Modal>
    </div>
  )
}

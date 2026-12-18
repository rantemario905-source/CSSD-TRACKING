/**
 * ==========================================================================
 * Downtime — catat waktu henti operasional CSSD (kode DT-YYMMDD-###)
 * --------------------------------------------------------------------------
 * Hanya satu downtime berjalan pada satu waktu. Timer berjalan ditampilkan
 * langsung selama downtime belum diselesaikan.
 * ==========================================================================
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { usePetugas } from '../context/PetugasContext.jsx'
import {
  ambilDowntime,
  mulaiDowntime,
  selesaikanDowntime,
} from '../services/cssdService.js'
import {
  durasiMenit,
  formatDurasi,
  formatTanggalWaktu,
  formatJam,
} from '../utils/format.js'
import { pesanGalat } from '../utils/galat.js'
import { PENYEBAB_DOWNTIME, labelPenyebab } from '../utils/tahap.js'
import {
  Alert,
  Badge,
  Button,
  Field,
  KeadaanKosong,
  Select,
  Spinner,
  Textarea,
} from '../components/ui/index.js'

export default function Downtime() {
  const { petugas, bukaPemilih } = usePetugas()
  const [daftar, setDaftar] = useState([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState(null)
  const [pesan, setPesan] = useState(null)

  const [penyebab, setPenyebab] = useState('mesin_error')
  const [catatan, setCatatan] = useState('')
  const [kirimMulai, setKirimMulai] = useState(false)
  const [galatMulai, setGalatMulai] = useState(null)

  const [kirimSelesai, setKirimSelesai] = useState(false)
  const [galatSelesai, setGalatSelesai] = useState(null)

  const [sekarang, setSekarang] = useState(() => new Date())

  const terbuka = useMemo(() => daftar.find((d) => !d.selesai) || null, [daftar])

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      setDaftar(await ambilDowntime())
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
    if (!terbuka) return undefined
    setSekarang(new Date())
    const timer = window.setInterval(() => setSekarang(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [terbuka])

  async function mulai(event) {
    event.preventDefault()
    setGalatMulai(null)
    setPesan(null)
    if (!petugas) {
      setGalatMulai('Pilih petugas terlebih dahulu agar downtime tercatat atas nama Anda.')
      bukaPemilih()
      return
    }
    if (penyebab === 'lain' && !catatan.trim()) {
      setGalatMulai('Jelaskan penyebab downtime pada kolom catatan bila memilih "Lain-lain".')
      return
    }
    setKirimMulai(true)
    try {
      const hasil = await mulaiDowntime({
        petugas_id: petugas.id,
        penyebab,
        catatan: catatan.trim() || null,
      })
      setCatatan('')
      setPenyebab('mesin_error')
      setPesan(hasil.pesan || 'Downtime dimulai.')
      await muat()
    } catch (err) {
      setGalatMulai(pesanGalat(err))
    } finally {
      setKirimMulai(false)
    }
  }

  async function selesaikan() {
    if (!terbuka) return
    setGalatSelesai(null)
    setPesan(null)
    setKirimSelesai(true)
    try {
      const hasil = await selesaikanDowntime(terbuka.id)
      setPesan(hasil.pesan || 'Downtime diselesaikan.')
      await muat()
    } catch (err) {
      setGalatSelesai(pesanGalat(err))
    } finally {
      setKirimSelesai(false)
    }
  }

  const durasiTerbuka = terbuka ? durasiMenit(terbuka.mulai, sekarang) : 0

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
          Downtime
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Catat waktu henti operasional akibat mesin error, listrik, air, atau kendala lain.
        </p>
      </header>

      {pesan && (
        <Alert variant="sukses" title="Tercatat">
          {pesan}
        </Alert>
      )}
      {galat && (
        <Alert variant="bahaya" title="Data downtime gagal dimuat">
          <p>{galat}</p>
          <Button variant="sekunder" size="sm" className="mt-2" onClick={muat}>
            Coba lagi
          </Button>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start">
        <section className="kartu overflow-hidden" aria-labelledby="judul-status-downtime">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <h2 id="judul-status-downtime" className="text-sm font-bold text-slate-800">
              Status saat ini
            </h2>
            <Badge variant={terbuka ? 'peringatan' : 'netral'} dot={Boolean(terbuka)}>
              {terbuka ? 'Downtime berjalan' : 'Operasional normal'}
            </Badge>
          </div>

          {terbuka ? (
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Kode downtime
                  </p>
                  <p className="break-all font-mono text-lg font-extrabold text-slate-900">
                    {terbuka.kode}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-amber-800">
                    {labelPenyebab(terbuka.penyebab)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Sudah berlangsung
                  </p>
                  <p className="angka text-xl font-extrabold text-amber-800" role="timer" aria-live="off">
                    {formatDurasi(durasiTerbuka)}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-kontrol border border-amber-200 bg-amber-50/60 p-3.5 text-sm">
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Mulai
                  </dt>
                  <dd className="angka mt-0.5 text-[13px] text-slate-700">
                    {formatTanggalWaktu(terbuka.mulai)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Petugas
                  </dt>
                  <dd className="mt-0.5 text-[13px] text-slate-700">{terbuka.petugas?.nama || '—'}</dd>
                </div>
                {terbuka.catatan && (
                  <div className="col-span-2 min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Catatan
                    </dt>
                    <dd className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-slate-700">
                      {terbuka.catatan}
                    </dd>
                  </div>
                )}
              </dl>

              {galatSelesai && <Alert variant="bahaya">{galatSelesai}</Alert>}

              <Button variant="utama" onClick={selesaikan} memuat={kirimSelesai}>
                Selesaikan Downtime
              </Button>
            </div>
          ) : (
            <div className="p-4 sm:p-5">
              <p className="text-sm leading-relaxed text-slate-500">
                Tidak ada downtime berjalan. Bila terjadi gangguan, catat di formulir sebelah agar
                waktunya terekam pada laporan.
              </p>
            </div>
          )}
        </section>

        <section className="kartu overflow-hidden" aria-labelledby="judul-mulai-downtime">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 id="judul-mulai-downtime" className="text-sm font-bold text-slate-800">
              Mulai downtime
            </h2>
          </div>
          <form onSubmit={mulai} className="space-y-3.5 p-4 sm:p-5" noValidate>
            {terbuka && (
              <Alert variant="peringatan">
                Selesaikan downtime <strong className="font-mono">{terbuka.kode}</strong> terlebih
                dahulu sebelum mencatat downtime baru.
              </Alert>
            )}
            {galatMulai && <Alert variant="bahaya">{galatMulai}</Alert>}

            <fieldset disabled={Boolean(terbuka)} className="space-y-3.5">
              <Field label="Penyebab" htmlFor="penyebab" wajib>
                <Select
                  id="penyebab"
                  value={penyebab}
                  onChange={(e) => setPenyebab(e.target.value)}
                  required
                >
                  {PENYEBAB_DOWNTIME.map((p) => (
                    <option key={p.nilai} value={p.nilai}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label={penyebab === 'lain' ? 'Catatan (wajib)' : 'Catatan (opsional)'}
                htmlFor="catatanDowntime"
                hint="Jelaskan gangguan yang terjadi, mis. autoklaf tidak mencapai suhu."
              >
                <Textarea
                  id="catatanDowntime"
                  rows={3}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="mis. Autoklaf 2 error E3, menunggu teknisi"
                  required={penyebab === 'lain'}
                />
              </Field>

              {!petugas && (
                <Alert variant="peringatan" title="Petugas belum dipilih">
                  <p>Pilih nama petugas yang sedang bertugas sebelum mencatat downtime.</p>
                  <Button variant="sekunder" size="sm" className="mt-2" onClick={bukaPemilih}>
                    Pilih petugas
                  </Button>
                </Alert>
              )}

              <Button
                type="submit"
                className="w-full"
                memuat={kirimMulai}
                disabled={Boolean(terbuka) || !petugas}
              >
                Mulai Downtime
              </Button>
            </fieldset>
          </form>
        </section>
      </div>

      <section className="kartu overflow-hidden" aria-labelledby="judul-riwayat-downtime">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 id="judul-riwayat-downtime" className="text-sm font-bold text-slate-800">
            Riwayat downtime <span className="font-normal text-slate-500">({daftar.length})</span>
          </h2>
          <Button variant="hantu" size="sm" onClick={muat} memuat={memuat}>
            Muat ulang
          </Button>
        </div>

        {memuat && daftar.length === 0 ? (
          <div className="flex justify-center py-8">
            <Spinner label="Memuat downtime…" />
          </div>
        ) : daftar.length === 0 ? (
          <KeadaanKosong
            judul="Belum ada downtime"
            pesan="Semoga operasional lancar. Catatan downtime yang pernah terjadi akan tersimpan di sini."
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="tabel-data">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Mulai</th>
                    <th>Selesai</th>
                    <th>Durasi</th>
                    <th>Penyebab</th>
                    <th>Catatan</th>
                    <th>Petugas</th>
                  </tr>
                </thead>
                <tbody>
                  {daftar.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap font-mono text-[13px] font-bold text-slate-800">
                        {d.kode}
                      </td>
                      <td className="angka whitespace-nowrap text-xs text-slate-600">
                        {formatTanggalWaktu(d.mulai)}
                      </td>
                      <td className="angka whitespace-nowrap text-xs text-slate-600">
                        {d.selesai ? (
                          formatTanggalWaktu(d.selesai)
                        ) : (
                          <Badge variant="peringatan" dot>
                            Berjalan
                          </Badge>
                        )}
                      </td>
                      <td className="angka whitespace-nowrap text-xs">
                        {d.selesai
                          ? formatDurasi(durasiMenit(d.mulai, d.selesai))
                          : formatDurasi(durasiTerbuka)}
                      </td>
                      <td className="whitespace-nowrap">{labelPenyebab(d.penyebab)}</td>
                      <td className="min-w-[160px] max-w-[260px] whitespace-pre-line break-words text-xs text-slate-600">
                        {d.catatan || '—'}
                      </td>
                      <td className="whitespace-nowrap">{d.petugas?.nama || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-slate-100 md:hidden">
              {daftar.map((d) => (
                <li key={d.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-all font-mono text-[13px] font-bold text-slate-800">
                        {d.kode}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-700">
                        {labelPenyebab(d.penyebab)}
                      </p>
                    </div>
                    {d.selesai ? (
                      <Badge variant="netral">Selesai</Badge>
                    ) : (
                      <Badge variant="peringatan" dot>
                        Berjalan
                      </Badge>
                    )}
                  </div>
                  <p className="angka mt-1.5 text-xs text-slate-500">
                    {formatTanggalWaktu(d.mulai)} – {d.selesai ? formatJam(d.selesai) : 'sekarang'} ·{' '}
                    {formatDurasi(
                      d.selesai ? durasiMenit(d.mulai, d.selesai) : durasiTerbuka,
                    )}
                  </p>
                  {d.catatan && (
                    <p className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-slate-600">
                      {d.catatan}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-slate-400">
                    Petugas: {d.petugas?.nama || '—'}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}

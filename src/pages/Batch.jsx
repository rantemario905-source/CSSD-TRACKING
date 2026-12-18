/**
 * ==========================================================================
 * Batch Sterilisasi — satu batch berjalan pada satu waktu
 * --------------------------------------------------------------------------
 * Mulai batch → catat putaran pada tahap sterilisasi → tutup batch.
 * ==========================================================================
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePetugas } from '../context/PetugasContext.jsx'
import { ambilBatch, mulaiBatch, selesaiBatch } from '../services/cssdService.js'
import { formatTanggalWaktu, formatDurasi } from '../utils/format.js'
import { pesanGalat } from '../utils/galat.js'
import {
  Alert,
  Badge,
  Button,
  Field,
  IkonPlus,
  Input,
  KeadaanKosong,
  Modal,
  Spinner,
} from '../components/ui/index.js'

const AWALAN_MULAI = {
  mesin: 'Tuttnauer 3870EA',
  muatan: 'Set instrumen bedah',
  suhu: '134',
  tekanan: '2.1',
  durasi_menit: '18',
}

function Info({ label, nilai }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 break-words text-[13px] text-slate-700">{nilai}</dd>
    </div>
  )
}

function hitungIndikator(batch) {
  const daftar = batch?.putaran || []
  return {
    total: daftar.length,
    lulus: daftar.filter((p) => p.indikator_lulus === true).length,
    gagal: daftar.filter((p) => p.indikator_lulus === false).length,
  }
}

export default function Batch() {
  const { petugas, bukaPemilih } = usePetugas()
  const [daftar, setDaftar] = useState([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState(null)
  const [pesan, setPesan] = useState(null)

  const [modalMulai, setModalMulai] = useState(false)
  const [form, setForm] = useState(AWALAN_MULAI)
  const [galatForm, setGalatForm] = useState(null)
  const [kirimMulai, setKirimMulai] = useState(false)

  const [tutupTarget, setTutupTarget] = useState(null)
  const [kirimTutup, setKirimTutup] = useState(false)
  const [galatTutup, setGalatTutup] = useState(null)

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      setDaftar(await ambilBatch())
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

  const berjalan = useMemo(() => daftar.find((b) => b.status === 'berjalan') || null, [daftar])

  function bukaModalMulai() {
    setForm(AWALAN_MULAI)
    setGalatForm(null)
    setModalMulai(true)
  }

  function ubahKolom(kolom) {
    return (e) => setForm((lama) => ({ ...lama, [kolom]: e.target.value }))
  }

  async function tanganiMulai(event) {
    event.preventDefault()
    setGalatForm(null)
    if (!petugas) {
      setGalatForm('Pilih petugas terlebih dahulu agar batch tercatat atas nama Anda.')
      return
    }
    if (!form.mesin.trim()) {
      setGalatForm('Nama mesin wajib diisi.')
      return
    }
    const suhu = Number(form.suhu)
    const tekanan = Number(form.tekanan)
    const durasi = Number(form.durasi_menit)
    if (!Number.isFinite(suhu) || suhu <= 0 || suhu > 200) {
      setGalatForm('Suhu tidak valid (harus 1–200 °C).')
      return
    }
    if (!Number.isFinite(tekanan) || tekanan < 0 || tekanan > 10) {
      setGalatForm('Tekanan tidak valid (harus 0–10 bar).')
      return
    }
    if (!Number.isInteger(durasi) || durasi <= 0 || durasi > 600) {
      setGalatForm('Durasi tidak valid (harus 1–600 menit, bilangan bulat).')
      return
    }
    setKirimMulai(true)
    try {
      const hasil = await mulaiBatch({
        petugas_id: petugas.id,
        mesin: form.mesin.trim(),
        muatan: form.muatan.trim(),
        suhu,
        tekanan,
        durasi_menit: durasi,
      })
      setModalMulai(false)
      setPesan(hasil.pesan || 'Batch sterilisasi dimulai.')
      await muat()
    } catch (err) {
      setGalatForm(pesanGalat(err))
    } finally {
      setKirimMulai(false)
    }
  }

  async function konfirmasiTutup() {
    if (!tutupTarget) return
    setGalatTutup(null)
    setKirimTutup(true)
    try {
      const hasil = await selesaiBatch(tutupTarget.id)
      setTutupTarget(null)
      setPesan(hasil.pesan || 'Batch ditutup.')
      await muat()
    } catch (err) {
      setGalatTutup(pesanGalat(err))
    } finally {
      setKirimTutup(false)
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Batch Sterilisasi
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola siklus autoklaf: mulai batch, catat hasil sterilisasi tiap set, lalu tutup batch.
          </p>
        </div>
        <Button onClick={bukaModalMulai} disabled={Boolean(berjalan)}>
          <IkonPlus className="h-4 w-4" />
          Mulai Batch
        </Button>
      </header>

      {pesan && (
        <Alert variant="sukses" title="Tercatat">
          {pesan}
        </Alert>
      )}
      {galat && (
        <Alert variant="bahaya" title="Data batch gagal dimuat">
          <p>{galat}</p>
          <Button variant="sekunder" size="sm" className="mt-2" onClick={muat}>
            Coba lagi
          </Button>
        </Alert>
      )}

      {memuat && daftar.length === 0 ? (
        <div className="flex justify-center py-10">
          <Spinner label="Memuat batch…" />
        </div>
      ) : (
        <>
          <section className="kartu overflow-hidden" aria-labelledby="judul-berjalan">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <h2 id="judul-berjalan" className="text-sm font-bold text-slate-800">
                Batch berjalan
              </h2>
              <Badge variant={berjalan ? 'proses' : 'netral'} dot={Boolean(berjalan)}>
                {berjalan ? 'Sedang berjalan' : 'Tidak ada batch berjalan'}
              </Badge>
            </div>

            {berjalan ? (
              <div className="space-y-4 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Kode batch
                    </p>
                    <p className="break-all font-mono text-lg font-extrabold text-slate-900">
                      {berjalan.kode}
                    </p>
                    <p className="text-sm text-slate-600">{berjalan.mesin}</p>
                  </div>
                  <Button variant="bahayaLembut" onClick={() => { setGalatTutup(null); setTutupTarget(berjalan) }}>
                    Tutup Batch
                  </Button>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-kontrol border border-slate-200 bg-slate-50/60 p-3.5 sm:grid-cols-4">
                  <Info label="Suhu" nilai={`${berjalan.suhu} °C`} />
                  <Info label="Tekanan" nilai={`${berjalan.tekanan} bar`} />
                  <Info label="Durasi" nilai={formatDurasi(berjalan.durasi_menit)} />
                  <Info label="Mulai" nilai={formatTanggalWaktu(berjalan.dibuat_pada)} />
                  <Info label="Muatan" nilai={berjalan.muatan || '—'} />
                  <Info label="Petugas" nilai={berjalan.petugas?.nama || '—'} />
                  <Info label="Set tercatat" nilai={`${hitungIndikator(berjalan).total} putaran`} />
                  <Info
                    label="Hasil indikator"
                    nilai={`${hitungIndikator(berjalan).lulus} lulus · ${hitungIndikator(berjalan).gagal} gagal`}
                  />
                </dl>

                <p className="text-xs leading-relaxed text-slate-500">
                  Proses sterilisasi setiap set melalui menu{' '}
                  <Link to="/proses" className="font-semibold text-aksen underline">
                    Proses
                  </Link>{' '}
                  dengan memilih batch ini. Tutup batch setelah semua set selesai disterilisasi.
                </p>
              </div>
            ) : (
              <KeadaanKosong
                judul="Belum ada batch berjalan"
                pesan="Mulai batch saat autoklaf siap digunakan. Hanya boleh ada satu batch berjalan."
                aksi={
                  <Button onClick={bukaModalMulai}>
                    <IkonPlus className="h-4 w-4" />
                    Mulai Batch
                  </Button>
                }
              />
            )}
          </section>

          <section className="kartu overflow-hidden" aria-labelledby="judul-riwayat-batch">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <h2 id="judul-riwayat-batch" className="text-sm font-bold text-slate-800">
                Riwayat batch <span className="font-normal text-slate-500">({daftar.length})</span>
              </h2>
              <Button variant="hantu" size="sm" onClick={muat} memuat={memuat}>
                Muat ulang
              </Button>
            </div>

            {daftar.length === 0 ? (
              <KeadaanKosong
                judul="Belum ada batch"
                pesan="Batch yang sudah dimulai dan ditutup akan tercatat di sini."
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="tabel-data">
                    <thead>
                      <tr>
                        <th>Kode</th>
                        <th>Mulai</th>
                        <th>Mesin</th>
                        <th>Parameter</th>
                        <th>Petugas</th>
                        <th>Putaran</th>
                        <th>Indikator</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {daftar.map((b) => {
                        const h = hitungIndikator(b)
                        return (
                          <tr key={b.id} className="hover:bg-slate-50">
                            <td className="whitespace-nowrap font-mono text-[13px] font-bold text-slate-800">
                              {b.kode || '—'}
                            </td>
                            <td className="angka whitespace-nowrap text-xs text-slate-600">
                              {formatTanggalWaktu(b.dibuat_pada)}
                              {b.selesai_pada && (
                                <span className="block text-slate-400">
                                  selesai {formatTanggalWaktu(b.selesai_pada)}
                                </span>
                              )}
                            </td>
                            <td className="min-w-[130px]">
                              {b.mesin}
                              <span className="block text-xs text-slate-500">{b.muatan}</span>
                            </td>
                            <td className="whitespace-nowrap text-xs text-slate-600">
                              {b.suhu} °C · {b.tekanan} bar
                              <span className="block text-slate-400">
                                {formatDurasi(b.durasi_menit)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap">{b.petugas?.nama || '—'}</td>
                            <td className="angka whitespace-nowrap">{h.total}</td>
                            <td className="whitespace-nowrap text-xs">
                              <span className="text-green-700">{h.lulus} lulus</span>
                              {' · '}
                              <span className={h.gagal > 0 ? 'font-semibold text-red-700' : 'text-slate-500'}>
                                {h.gagal} gagal
                              </span>
                            </td>
                            <td>
                              <Badge variant={b.status === 'berjalan' ? 'proses' : 'netral'} dot={b.status === 'berjalan'}>
                                {b.status === 'berjalan' ? 'Berjalan' : 'Selesai'}
                              </Badge>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <ul className="divide-y divide-slate-100 md:hidden">
                  {daftar.map((b) => {
                    const h = hitungIndikator(b)
                    return (
                      <li key={b.id} className="px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="break-all font-mono text-[13px] font-bold text-slate-800">
                              {b.kode || '—'}
                            </p>
                            <p className="mt-0.5 text-sm text-slate-600">{b.mesin}</p>
                          </div>
                          <Badge variant={b.status === 'berjalan' ? 'proses' : 'netral'} dot={b.status === 'berjalan'}>
                            {b.status === 'berjalan' ? 'Berjalan' : 'Selesai'}
                          </Badge>
                        </div>
                        <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                          <div>
                            <dt className="text-slate-400">Mulai</dt>
                            <dd className="angka text-slate-600">{formatTanggalWaktu(b.dibuat_pada)}</dd>
                          </div>
                          <div>
                            <dt className="text-slate-400">Parameter</dt>
                            <dd className="text-slate-600">
                              {b.suhu} °C · {b.tekanan} bar · {formatDurasi(b.durasi_menit)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-slate-400">Petugas</dt>
                            <dd className="text-slate-600">{b.petugas?.nama || '—'}</dd>
                          </div>
                          <div>
                            <dt className="text-slate-400">Putaran / indikator</dt>
                            <dd className="text-slate-600">
                              {h.total} set · {h.lulus} lulus · {h.gagal} gagal
                            </dd>
                          </div>
                        </dl>
                        {b.status === 'berjalan' && (
                          <Button
                            variant="bahayaLembut"
                            size="sm"
                            className="mt-2"
                            onClick={() => {
                              setGalatTutup(null)
                              setTutupTarget(b)
                            }}
                          >
                            Tutup Batch
                          </Button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </section>
        </>
      )}

      <Modal terbuka={modalMulai} onTutup={() => setModalMulai(false)} judul="Mulai Batch Sterilisasi">
        <form onSubmit={tanganiMulai} className="space-y-3.5" noValidate>
          {galatForm && <Alert variant="bahaya">{galatForm}</Alert>}

          <Field label="Mesin autoklaf" htmlFor="mesin" wajib>
            <Input id="mesin" value={form.mesin} onChange={ubahKolom('mesin')} required />
          </Field>

          <Field label="Muatan / keterangan" htmlFor="muatan" hint="mis. Set instrumen bedah, 6 set">
            <Input id="muatan" value={form.muatan} onChange={ubahKolom('muatan')} />
          </Field>

          <div className="grid grid-cols-3 gap-2.5">
            <Field label="Suhu (°C)" htmlFor="suhu" wajib>
              <Input
                id="suhu"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="1"
                max="200"
                value={form.suhu}
                onChange={ubahKolom('suhu')}
                required
              />
            </Field>
            <Field label="Tekanan (bar)" htmlFor="tekanan" wajib>
              <Input
                id="tekanan"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                max="10"
                value={form.tekanan}
                onChange={ubahKolom('tekanan')}
                required
              />
            </Field>
            <Field label="Durasi (menit)" htmlFor="durasi" wajib>
              <Input
                id="durasi"
                type="number"
                inputMode="numeric"
                step="1"
                min="1"
                max="600"
                value={form.durasi_menit}
                onChange={ubahKolom('durasi_menit')}
                required
              />
            </Field>
          </div>

          {!petugas && (
            <Alert variant="peringatan" title="Petugas belum dipilih">
              <p>Pilih nama petugas yang sedang bertugas agar batch tercatat atas nama yang benar.</p>
              <Button variant="sekunder" size="sm" className="mt-2" onClick={bukaPemilih}>
                Pilih petugas
              </Button>
            </Alert>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button variant="sekunder" onClick={() => setModalMulai(false)}>
              Batal
            </Button>
            <Button type="submit" memuat={kirimMulai} disabled={!petugas}>
              Mulai Batch
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        terbuka={Boolean(tutupTarget)}
        onTutup={() => setTutupTarget(null)}
        judul="Tutup Batch"
        lebar="max-w-md"
      >
        {tutupTarget && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-600">
              Tutup batch <strong className="font-mono text-slate-800">{tutupTarget.kode}</strong>?
              Setelah ditutup, set tidak dapat dicatat lagi pada batch ini.
            </p>
            {galatTutup && <Alert variant="bahaya">{galatTutup}</Alert>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="sekunder" onClick={() => setTutupTarget(null)}>
                Batal
              </Button>
              <Button variant="bahaya" memuat={kirimTutup} onClick={konfirmasiTutup}>
                Ya, Tutup Batch
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

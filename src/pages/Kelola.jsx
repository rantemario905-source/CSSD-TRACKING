/**
 * ==========================================================================
 * Kelola — master petugas & set alat (CSSD/Admin)
 * --------------------------------------------------------------------------
 * Tab lewat URL: ?tab=petugas (default) | ?tab=set
 * CSSD hanya mengelola petugas ruangan sendiri; admin semua ruangan.
 * ==========================================================================
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePetugas } from '../context/PetugasContext.jsx'
import {
  ambilIsiSet,
  ambilPetugas,
  ambilRuangan,
  ambilSemuaSet,
  hapusIsiSet,
  simpanIsiSet,
  simpanPetugas,
  simpanSetAlat,
} from '../services/cssdService.js'
import { pesanGalat } from '../utils/galat.js'
import {
  Alert,
  Badge,
  Button,
  Field,
  IkonEdit,
  IkonHapus,
  IkonPlus,
  Input,
  KeadaanKosong,
  Modal,
  Select,
  Spinner,
} from '../components/ui/index.js'

const FORM_PETUGAS_KOSONG = { id: null, nama: '', nik: '', ruangan_id: '', aktif: true }
const FORM_SET_KOSONG = { id: null, kode: '', nama: '', aktif: true }
const FORM_ISI_KOSONG = { id: null, nama_alat: '', jumlah: '1' }

export default function Kelola() {
  const { profil, apakahAdmin } = useAuth()
  const { muatUlangPetugas } = usePetugas()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'set' ? 'set' : 'petugas'

  function gantiTab(baru) {
    setPesan(null)
    setSearchParams(baru === 'set' ? { tab: 'set' } : {}, { replace: true })
  }

  const [ruangan, setRuangan] = useState([])
  const [pesan, setPesan] = useState(null)

  // ------------------------------------------------------------------ Petugas
  const [petugasList, setPetugasList] = useState([])
  const [memuatPetugas, setMemuatPetugas] = useState(true)
  const [galatPetugas, setGalatPetugas] = useState(null)
  const [formPetugas, setFormPetugas] = useState(null)
  const [galatFormPetugas, setGalatFormPetugas] = useState(null)
  const [kirimPetugas, setKirimPetugas] = useState(false)

  // ------------------------------------------------------------------ Set alat
  const [sets, setSets] = useState([])
  const [memuatSet, setMemuatSet] = useState(true)
  const [galatSet, setGalatSet] = useState(null)
  const [formSet, setFormSet] = useState(null)
  const [galatFormSet, setGalatFormSet] = useState(null)
  const [kirimSet, setKirimSet] = useState(false)

  // ------------------------------------------------------------------ Isi set
  const [setIsi, setSetIsi] = useState(null)
  const [isiList, setIsiList] = useState([])
  const [memuatIsi, setMemuatIsi] = useState(false)
  const [galatIsi, setGalatIsi] = useState(null)
  const [formIsi, setFormIsi] = useState(null)
  const [galatFormIsi, setGalatFormIsi] = useState(null)
  const [kirimIsi, setKirimIsi] = useState(false)
  const [hapusIsi, setHapusIsi] = useState(null)
  const [kirimHapusIsi, setKirimHapusIsi] = useState(false)

  const muatPetugas = useCallback(async () => {
    setMemuatPetugas(true)
    try {
      setPetugasList(await ambilPetugas())
      setGalatPetugas(null)
    } catch (err) {
      setGalatPetugas(pesanGalat(err))
    } finally {
      setMemuatPetugas(false)
    }
  }, [])

  const muatSet = useCallback(async () => {
    setMemuatSet(true)
    try {
      setSets(await ambilSemuaSet())
      setGalatSet(null)
    } catch (err) {
      setGalatSet(pesanGalat(err))
    } finally {
      setMemuatSet(false)
    }
  }, [])

  useEffect(() => {
    ambilRuangan()
      .then(setRuangan)
      .catch(() => setRuangan([]))
    muatPetugas()
    muatSet()
  }, [muatPetugas, muatSet])

  const ruanganAktif = useMemo(() => ruangan.filter((r) => r.aktif), [ruangan])
  const pilihanRuangan = useMemo(
    () => (apakahAdmin ? ruanganAktif : ruanganAktif.filter((r) => r.id === profil?.ruangan_id)),
    [apakahAdmin, ruanganAktif, profil?.ruangan_id],
  )

  // ------------------------------------------------------------------ Handler petugas
  function bukaTambahPetugas() {
    setGalatFormPetugas(null)
    setFormPetugas({
      ...FORM_PETUGAS_KOSONG,
      ruangan_id: apakahAdmin ? '' : String(profil?.ruangan_id || ''),
    })
  }

  function bukaUbahPetugas(p) {
    setGalatFormPetugas(null)
    setFormPetugas({
      id: p.id,
      nama: p.nama,
      nik: p.nik || '',
      ruangan_id: String(p.ruangan_id || ''),
      aktif: Boolean(p.aktif),
    })
  }

  async function tanganiSimpanPetugas(event) {
    event.preventDefault()
    setGalatFormPetugas(null)
    if (!formPetugas.nama.trim()) {
      setGalatFormPetugas('Nama petugas wajib diisi.')
      return
    }
    if (!formPetugas.ruangan_id) {
      setGalatFormPetugas('Ruangan wajib dipilih.')
      return
    }
    setKirimPetugas(true)
    try {
      const hasil = await simpanPetugas({
        id: formPetugas.id,
        ruangan_id: Number(formPetugas.ruangan_id),
        nama: formPetugas.nama.trim(),
        nik: formPetugas.nik.trim() || null,
        aktif: formPetugas.aktif,
      })
      setFormPetugas(null)
      setPesan(hasil?.pesan || 'Data petugas disimpan.')
      await muatPetugas()
      muatUlangPetugas()
    } catch (err) {
      setGalatFormPetugas(pesanGalat(err))
    } finally {
      setKirimPetugas(false)
    }
  }

  // ------------------------------------------------------------------ Handler set
  function bukaTambahSet() {
    setGalatFormSet(null)
    setFormSet({ ...FORM_SET_KOSONG })
  }

  function bukaUbahSet(s) {
    setGalatFormSet(null)
    setFormSet({ id: s.id, kode: s.kode, nama: s.nama, aktif: Boolean(s.aktif) })
  }

  async function tanganiSimpanSet(event) {
    event.preventDefault()
    setGalatFormSet(null)
    if (!formSet.kode.trim()) {
      setGalatFormSet('Kode set wajib diisi.')
      return
    }
    if (!formSet.nama.trim()) {
      setGalatFormSet('Nama set wajib diisi.')
      return
    }
    setKirimSet(true)
    try {
      const hasil = await simpanSetAlat({
        id: formSet.id,
        kode: formSet.kode.trim().toUpperCase(),
        nama: formSet.nama.trim(),
        aktif: formSet.aktif,
      })
      setFormSet(null)
      setPesan(hasil?.pesan || 'Set alat disimpan.')
      await muatSet()
    } catch (err) {
      setGalatFormSet(pesanGalat(err))
    } finally {
      setKirimSet(false)
    }
  }

  // ------------------------------------------------------------------ Handler isi set
  const muatIsi = useCallback(async (setId) => {
    setMemuatIsi(true)
    try {
      setIsiList(await ambilIsiSet(setId))
      setGalatIsi(null)
    } catch (err) {
      setGalatIsi(pesanGalat(err))
    } finally {
      setMemuatIsi(false)
    }
  }, [])

  function bukaIsiSet(s) {
    setSetIsi(s)
    setIsiList([])
    setGalatIsi(null)
    setFormIsi(null)
    setGalatFormIsi(null)
    setHapusIsi(null)
    setPesan(null)
    muatIsi(s.id)
  }

  function tutupIsiSet() {
    setSetIsi(null)
    setFormIsi(null)
    setHapusIsi(null)
    setGalatFormIsi(null)
    setGalatIsi(null)
  }

  function bukaTambahIsi() {
    setGalatFormIsi(null)
    setHapusIsi(null)
    setFormIsi({ ...FORM_ISI_KOSONG })
  }

  function bukaUbahIsi(item) {
    setGalatFormIsi(null)
    setHapusIsi(null)
    setFormIsi({ id: item.id, nama_alat: item.nama_alat, jumlah: String(item.jumlah) })
  }

  async function tanganiSimpanIsi(event) {
    event.preventDefault()
    if (!formIsi || !setIsi) return
    setGalatFormIsi(null)
    const nama = formIsi.nama_alat.trim()
    const jumlah = Number(formIsi.jumlah)
    if (!nama) {
      setGalatFormIsi('Nama alat wajib diisi.')
      return
    }
    if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 1000) {
      setGalatFormIsi('Jumlah harus bilangan bulat 1–1000.')
      return
    }
    setKirimIsi(true)
    try {
      await simpanIsiSet({ id: formIsi.id, set_id: setIsi.id, nama_alat: nama, jumlah })
      setFormIsi(null)
      setPesan('Isi set disimpan.')
      await muatIsi(setIsi.id)
      muatSet()
    } catch (err) {
      setGalatFormIsi(pesanGalat(err))
    } finally {
      setKirimIsi(false)
    }
  }

  async function konfirmasiHapusIsi() {
    if (!hapusIsi || !setIsi) return
    setGalatIsi(null)
    setKirimHapusIsi(true)
    try {
      await hapusIsiSet(hapusIsi.id)
      setHapusIsi(null)
      setPesan('Item isi set dihapus.')
      await muatIsi(setIsi.id)
      muatSet()
    } catch (err) {
      setGalatIsi(pesanGalat(err))
    } finally {
      setKirimHapusIsi(false)
    }
  }

  const jumlahItemSet = (s) => (s.isi_set || []).reduce((total, i) => total + (Number(i.jumlah) || 0), 0)

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">Kelola</h1>
        <p className="mt-1 text-sm text-slate-500">
          Master data petugas dan set alat beserta isi checklist-nya.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Jenis data master"
        className="inline-flex w-full gap-1 rounded-kontrol border border-slate-200 bg-white p-1 sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'petugas'}
          onClick={() => gantiTab('petugas')}
          className={`min-h-[44px] flex-1 rounded-kontrol px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen sm:flex-none ${
            tab === 'petugas' ? 'bg-aksen text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Petugas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'set'}
          onClick={() => gantiTab('set')}
          className={`min-h-[44px] flex-1 rounded-kontrol px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen sm:flex-none ${
            tab === 'set' ? 'bg-aksen text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Set Alat
        </button>
      </div>

      {pesan && tab === 'petugas' && (
        <Alert variant="sukses" title="Tersimpan">
          {pesan}
        </Alert>
      )}

      {tab === 'petugas' ? (
        <section className="kartu overflow-hidden" aria-labelledby="judul-petugas">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <h2 id="judul-petugas" className="text-sm font-bold text-slate-800">
              Daftar petugas{' '}
              <span className="font-normal text-slate-500">({petugasList.length})</span>
            </h2>
            <Button size="sm" onClick={bukaTambahPetugas}>
              <IkonPlus className="h-4 w-4" />
              Tambah Petugas
            </Button>
          </div>

          {galatPetugas && (
            <div className="p-4">
              <Alert variant="bahaya" title="Daftar petugas gagal dimuat">
                <p>{galatPetugas}</p>
                <Button variant="sekunder" size="sm" className="mt-2" onClick={muatPetugas}>
                  Coba lagi
                </Button>
              </Alert>
            </div>
          )}

          {memuatPetugas && petugasList.length === 0 ? (
            <div className="flex justify-center py-8">
              <Spinner label="Memuat petugas…" />
            </div>
          ) : petugasList.length === 0 ? (
            <KeadaanKosong
              judul="Belum ada petugas"
              pesan="Tambahkan nama petugas agar dapat dipilih saat mencatat tahap."
              aksi={
                <Button onClick={bukaTambahPetugas}>
                  <IkonPlus className="h-4 w-4" />
                  Tambah Petugas
                </Button>
              }
            />
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="tabel-data">
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>NIK</th>
                      <th>Ruangan</th>
                      <th>Status</th>
                      <th>
                        <span className="sr-only">Aksi</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {petugasList.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="font-semibold text-slate-800">{p.nama}</td>
                        <td className="whitespace-nowrap font-mono text-xs text-slate-600">
                          {p.nik || '—'}
                        </td>
                        <td className="whitespace-nowrap">{p.ruangan?.nama || '—'}</td>
                        <td>
                          <Badge variant={p.aktif ? 'selesai' : 'netral'} dot={p.aktif}>
                            {p.aktif ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </td>
                        <td className="text-right">
                          <Button variant="hantu" size="sm" onClick={() => bukaUbahPetugas(p)}>
                            <IkonEdit className="h-4 w-4" />
                            Ubah
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-slate-100 md:hidden">
                {petugasList.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-bold text-slate-800">{p.nama}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {[p.nik ? `NIK ${p.nik}` : null, p.ruangan?.nama].filter(Boolean).join(' · ') || '—'}
                      </p>
                      <span className="mt-1 inline-block">
                        <Badge variant={p.aktif ? 'selesai' : 'netral'} dot={p.aktif}>
                          {p.aktif ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </span>
                    </div>
                    <Button variant="sekunder" size="sm" onClick={() => bukaUbahPetugas(p)}>
                      <IkonEdit className="h-4 w-4" />
                      Ubah
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="border-t border-slate-100 px-4 py-2.5 text-xs leading-relaxed text-slate-500">
            Hanya petugas berstatus aktif yang muncul di pilihan petugas. Menonaktifkan petugas
            tidak menghapus riwayat catatan tahapnya.
          </p>
        </section>
      ) : (
        <section className="kartu overflow-hidden" aria-labelledby="judul-set">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <h2 id="judul-set" className="text-sm font-bold text-slate-800">
              Daftar set alat{' '}
              <span className="font-normal text-slate-500">({sets.length})</span>
            </h2>
            <Button size="sm" onClick={bukaTambahSet}>
              <IkonPlus className="h-4 w-4" />
              Tambah Set
            </Button>
          </div>

          {pesan && (
            <div className="p-4 pb-0">
              <Alert variant="sukses" title="Tersimpan">
                {pesan}
              </Alert>
            </div>
          )}

          {galatSet && (
            <div className="p-4">
              <Alert variant="bahaya" title="Daftar set alat gagal dimuat">
                <p>{galatSet}</p>
                <Button variant="sekunder" size="sm" className="mt-2" onClick={muatSet}>
                  Coba lagi
                </Button>
              </Alert>
            </div>
          )}

          {memuatSet && sets.length === 0 ? (
            <div className="flex justify-center py-8">
              <Spinner label="Memuat set alat…" />
            </div>
          ) : sets.length === 0 ? (
            <KeadaanKosong
              judul="Belum ada set alat"
              pesan="Tambahkan set alat beserta daftar isi alatnya agar dapat diterima dan diproses."
              aksi={
                <Button onClick={bukaTambahSet}>
                  <IkonPlus className="h-4 w-4" />
                  Tambah Set
                </Button>
              }
            />
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="tabel-data">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Nama set</th>
                      <th>Jenis alat</th>
                      <th>Status</th>
                      <th>
                        <span className="sr-only">Aksi</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sets.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap font-mono text-[13px] font-bold text-slate-800">
                          {s.kode}
                        </td>
                        <td className="min-w-[160px] font-semibold text-slate-800">{s.nama}</td>
                        <td className="text-xs text-slate-600">
                          {(s.isi_set || []).length} item · {jumlahItemSet(s)} buah
                        </td>
                        <td>
                          <Badge variant={s.aktif ? 'selesai' : 'netral'} dot={s.aktif}>
                            {s.aktif ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </td>
                        <td>
                          <div className="flex justify-end gap-1">
                            <Button variant="sekunder" size="sm" onClick={() => bukaIsiSet(s)}>
                              Isi alat
                            </Button>
                            <Button variant="hantu" size="sm" onClick={() => bukaUbahSet(s)}>
                              <IkonEdit className="h-4 w-4" />
                              Ubah
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-slate-100 md:hidden">
                {sets.map((s) => (
                  <li key={s.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-bold text-slate-800">{s.nama}</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">{s.kode}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {(s.isi_set || []).length} item · {jumlahItemSet(s)} buah
                        </p>
                      </div>
                      <Badge variant={s.aktif ? 'selesai' : 'netral'} dot={s.aktif}>
                        {s.aktif ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button variant="sekunder" size="sm" onClick={() => bukaIsiSet(s)}>
                        Isi alat
                      </Button>
                      <Button variant="hantu" size="sm" onClick={() => bukaUbahSet(s)}>
                        <IkonEdit className="h-4 w-4" />
                        Ubah
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="border-t border-slate-100 px-4 py-2.5 text-xs leading-relaxed text-slate-500">
            Checklist setiap tahap diambil dari daftar isi alat set. Set tanpa isi alat tidak dapat
            diproses.
          </p>
        </section>
      )}

      {/* Modal petugas */}
      <Modal
        terbuka={Boolean(formPetugas)}
        onTutup={() => setFormPetugas(null)}
        judul={formPetugas?.id ? 'Ubah Petugas' : 'Tambah Petugas'}
      >
        {formPetugas && (
          <form onSubmit={tanganiSimpanPetugas} className="space-y-3.5" noValidate>
            {galatFormPetugas && <Alert variant="bahaya">{galatFormPetugas}</Alert>}

            <Field label="Nama lengkap" htmlFor="namaPetugas" wajib>
              <Input
                id="namaPetugas"
                value={formPetugas.nama}
                onChange={(e) => setFormPetugas((l) => ({ ...l, nama: e.target.value }))}
                placeholder="mis. Ns. Siti Aminah"
                autoComplete="off"
                required
              />
            </Field>

            <Field label="NIK (opsional)" htmlFor="nikPetugas">
              <Input
                id="nikPetugas"
                value={formPetugas.nik}
                onChange={(e) => setFormPetugas((l) => ({ ...l, nik: e.target.value }))}
                placeholder="Nomor induk pegawai"
                autoComplete="off"
              />
            </Field>

            <Field
              label="Ruangan"
              htmlFor="ruanganPetugas"
              wajib
              hint={apakahAdmin ? 'Pilih ruangan tempat petugas bertugas.' : 'Akun CSSD hanya mengelola petugas ruangan sendiri.'}
            >
              <Select
                id="ruanganPetugas"
                value={formPetugas.ruangan_id}
                onChange={(e) => setFormPetugas((l) => ({ ...l, ruangan_id: e.target.value }))}
                disabled={!apakahAdmin}
                required
              >
                <option value="">— Pilih ruangan —</option>
                {pilihanRuangan.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nama}
                  </option>
                ))}
              </Select>
            </Field>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={formPetugas.aktif}
                onChange={(e) => setFormPetugas((l) => ({ ...l, aktif: e.target.checked }))}
                className="h-[18px] w-[18px] accent-aksen"
              />
              Petugas aktif (dapat dipilih saat proses)
            </label>

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button variant="sekunder" onClick={() => setFormPetugas(null)}>
                Batal
              </Button>
              <Button type="submit" memuat={kirimPetugas}>
                Simpan Petugas
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal set alat */}
      <Modal
        terbuka={Boolean(formSet)}
        onTutup={() => setFormSet(null)}
        judul={formSet?.id ? 'Ubah Set Alat' : 'Tambah Set Alat'}
      >
        {formSet && (
          <form onSubmit={tanganiSimpanSet} className="space-y-3.5" noValidate>
            {galatFormSet && <Alert variant="bahaya">{galatFormSet}</Alert>}

            <Field label="Kode set" htmlFor="kodeSet" wajib hint="Singkat & unik, mis. GV-SET, ST-01">
              <Input
                id="kodeSet"
                value={formSet.kode}
                onChange={(e) => setFormSet((l) => ({ ...l, kode: e.target.value.toUpperCase() }))}
                placeholder="mis. GV-SET"
                autoComplete="off"
                autoCapitalize="characters"
                className="font-mono"
                required
              />
            </Field>

            <Field label="Nama set" htmlFor="namaSet" wajib>
              <Input
                id="namaSet"
                value={formSet.nama}
                onChange={(e) => setFormSet((l) => ({ ...l, nama: e.target.value }))}
                placeholder="mis. Set Ginekologi Vaginal"
                autoComplete="off"
                required
              />
            </Field>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={formSet.aktif}
                onChange={(e) => setFormSet((l) => ({ ...l, aktif: e.target.checked }))}
                className="h-[18px] w-[18px] accent-aksen"
              />
              Set aktif (dapat diterima untuk putaran baru)
            </label>

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <Button variant="sekunder" onClick={() => setFormSet(null)}>
                Batal
              </Button>
              <Button type="submit" memuat={kirimSet}>
                Simpan Set
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal isi set */}
      <Modal
        terbuka={Boolean(setIsi)}
        onTutup={tutupIsiSet}
        judul={setIsi ? `Isi Alat: ${setIsi.nama}` : 'Isi Alat'}
        lebar="max-w-2xl"
      >
        {setIsi && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-500">
              Kode set <span className="font-mono font-semibold text-slate-700">{setIsi.kode}</span>.
              Daftar ini menjadi checklist yang dicentang pada setiap tahap.
            </p>

            {galatIsi && <Alert variant="bahaya">{galatIsi}</Alert>}

            {memuatIsi && isiList.length === 0 ? (
              <div className="flex justify-center py-6">
                <Spinner label="Memuat isi set…" />
              </div>
            ) : isiList.length === 0 ? (
              <div className="rounded-kontrol border border-dashed border-slate-300 px-4 py-5 text-center text-sm text-slate-500">
                Belum ada item alat pada set ini. Tambahkan minimal satu item.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-kontrol border border-slate-200">
                {isiList.map((item, idx) => (
                  <li key={item.id} className="flex items-start gap-2.5 px-3 py-2.5">
                    <span className="angka mt-0.5 w-6 shrink-0 text-xs text-slate-400">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-semibold text-slate-800">
                        {item.nama_alat}
                      </p>
                      <p className="text-xs text-slate-500">Jumlah: {item.jumlah}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button variant="hantu" size="sm" onClick={() => bukaUbahIsi(item)} aria-label={`Ubah ${item.nama_alat}`}>
                        <IkonEdit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="bahayaLembut"
                        size="sm"
                        onClick={() => setHapusIsi(item)}
                        aria-label={`Hapus ${item.nama_alat}`}
                      >
                        <IkonHapus className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {hapusIsi && (
              <Alert variant="peringatan" title="Hapus item isi set?">
                <p>
                  <strong>{hapusIsi.nama_alat}</strong> akan dihapus dari set {setIsi.nama}.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="sekunder" size="sm" onClick={() => setHapusIsi(null)}>
                    Batal
                  </Button>
                  <Button variant="bahaya" size="sm" memuat={kirimHapusIsi} onClick={konfirmasiHapusIsi}>
                    Ya, Hapus
                  </Button>
                </div>
              </Alert>
            )}

            {formIsi ? (
              <form
                onSubmit={tanganiSimpanIsi}
                className="space-y-3 rounded-kontrol border border-slate-200 bg-slate-50/60 p-3.5"
                noValidate
              >
                <h3 className="text-sm font-bold text-slate-800">
                  {formIsi.id ? 'Ubah item alat' : 'Tambah item alat'}
                </h3>
                {galatFormIsi && <Alert variant="bahaya">{galatFormIsi}</Alert>}
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
                  <Field label="Nama alat" htmlFor="namaAlatIsi" wajib>
                    <Input
                      id="namaAlatIsi"
                      value={formIsi.nama_alat}
                      onChange={(e) => setFormIsi((l) => ({ ...l, nama_alat: e.target.value }))}
                      placeholder="mis. Gunting jaringan"
                      autoComplete="off"
                      required
                    />
                  </Field>
                  <Field label="Jumlah" htmlFor="jumlahIsi" wajib>
                    <Input
                      id="jumlahIsi"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="1000"
                      step="1"
                      value={formIsi.jumlah}
                      onChange={(e) => setFormIsi((l) => ({ ...l, jumlah: e.target.value }))}
                      required
                    />
                  </Field>
                </div>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button variant="sekunder" size="sm" onClick={() => setFormIsi(null)}>
                    Batal
                  </Button>
                  <Button type="submit" size="sm" memuat={kirimIsi}>
                    {formIsi.id ? 'Simpan Perubahan' : 'Tambah Item'}
                  </Button>
                </div>
              </form>
            ) : (
              <Button variant="sekunder" onClick={bukaTambahIsi}>
                <IkonPlus className="h-4 w-4" />
                Tambah Item Alat
              </Button>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

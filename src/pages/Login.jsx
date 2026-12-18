/**
 * ==========================================================================
 * Halaman Login — akun bersama per ruangan
 * --------------------------------------------------------------------------
 * Petugas memilih ruangan/akun lalu memasukkan kata sandi. Email akun
 * dibentuk otomatis: <kode>@rsud-ami.local. Nama petugas dipilih setelah
 * login agar satu akun tetap dapat dipakai bergantian.
 * ==========================================================================
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { konfigurasiLengkap } from '../utils/supabaseClient.js'
import { pesanGalat as terjemahkanGalat } from '../utils/galat.js'
import {
  Alert,
  Button,
  Field,
  IkonMata,
  IkonMataTertutup,
  Input,
  LayarMemuat,
  Select,
} from '../components/ui/index.js'

const KUNCI_RUANGAN = 'cssd_ruangan_terakhir'

export const DAFTAR_AKUN = [
  { kode: 'cssd', label: 'Instalasi CSSD' },
  { kode: 'ugd', label: 'UGD' },
  { kode: 'ponek', label: 'Ponek' },
  { kode: 'poliklinik', label: 'Poliklinik' },
  { kode: 'rawat_inap', label: 'Rawat Inap' },
  { kode: 'admin', label: 'Admin IT' },
]

function bacaRuanganTersimpan() {
  try {
    const tersimpan = localStorage.getItem(KUNCI_RUANGAN)
    return DAFTAR_AKUN.some((a) => a.kode === tersimpan) ? tersimpan : 'cssd'
  } catch {
    return 'cssd'
  }
}

export default function Login() {
  const { sesi, profil, memuat, masuk, galat: galatProfil } = useAuth()
  const navigate = useNavigate()
  const lokasi = useLocation()

  const [ruangan, setRuangan] = useState(bacaRuanganTersimpan)
  const [kataSandi, setKataSandi] = useState('')
  const [tampilSandi, setTampilSandi] = useState(false)
  const [proses, setProses] = useState(false)
  const [pesanGalat, setPesanGalat] = useState(null)

  // Sudah login → lanjut ke tujuan (atau beranda)
  useEffect(() => {
    if (sesi && profil) {
      const dari = lokasi.state?.dari
      const tujuan = typeof dari === 'string' && dari.startsWith('/') && !dari.startsWith('/login') ? dari : '/'
      navigate(tujuan, { replace: true })
    }
  }, [sesi, profil, navigate, lokasi.state])

  if (memuat) return <LayarMemuat pesan="Memeriksa sesi…" />

  async function tanganiSubmit(event) {
    event.preventDefault()
    setPesanGalat(null)

    if (!ruangan) {
      setPesanGalat('Pilih ruangan terlebih dahulu.')
      return
    }
    if (!kataSandi) {
      setPesanGalat('Kata sandi wajib diisi.')
      return
    }

    setProses(true)
    try {
      await masuk(ruangan, kataSandi)
      try {
        localStorage.setItem(KUNCI_RUANGAN, ruangan)
      } catch {
        /* penyimpanan lokal tidak tersedia */
      }
      setKataSandi('')
    } catch (err) {
      const pesan = err?.message || ''
      setPesanGalat(
        /invalid login credentials/i.test(pesan)
          ? 'Kata sandi salah untuk akun ruangan ini.'
          : terjemahkanGalat(err) || 'Gagal masuk. Coba beberapa saat lagi.',
      )
    } finally {
      setProses(false)
    }
  }

  const akun = DAFTAR_AKUN.find((a) => a.kode === ruangan)

  return (
    <div className="flex min-h-[100dvh] flex-col bg-slate-50">
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex flex-col items-center text-center">
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt=""
              width="48"
              height="48"
              className="h-12 w-12 rounded-xl shadow-sm"
            />
            <h1 className="mt-3 text-xl font-extrabold tracking-tight text-slate-900">
              CSSD Tracing
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">RSUD Aji Muhammad Idris</p>
          </div>

          <section className="kartu p-5 sm:p-6" aria-labelledby="judul-masuk">
            <h2 id="judul-masuk" className="text-base font-bold text-slate-900">
              Masuk
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-500">
              Pilih ruangan/akun Anda, lalu masukkan kata sandi.
            </p>

            {!konfigurasiLengkap && (
              <Alert variant="peringatan" title="Konfigurasi belum lengkap" className="mt-4">
                Aplikasi belum terhubung ke database. Hubungi Admin IT.
              </Alert>
            )}

            {(pesanGalat || galatProfil) && (
              <Alert variant="bahaya" title="Gagal masuk" className="mt-4">
                {pesanGalat || terjemahkanGalat(galatProfil)}
              </Alert>
            )}

            <form onSubmit={tanganiSubmit} className="mt-5 space-y-4" noValidate>
              <Field label="Ruangan / Akun" htmlFor="ruangan" wajib>
                <Select
                  id="ruangan"
                  name="ruangan"
                  autoComplete="username"
                  value={ruangan}
                  onChange={(e) => setRuangan(e.target.value)}
                  disabled={proses || !konfigurasiLengkap}
                >
                  {DAFTAR_AKUN.map((a) => (
                    <option key={a.kode} value={a.kode}>
                      {a.label}
                    </option>
                  ))}
                </Select>
                {akun && (
                  <p className="mt-1 text-xs text-slate-500">
                    Akun: <span className="font-mono">{akun.kode}@rsud-ami.local</span>
                  </p>
                )}
              </Field>

              <Field label="Kata Sandi" htmlFor="kataSandi" wajib>
                <div className="relative">
                  <Input
                    id="kataSandi"
                    name="password"
                    type={tampilSandi ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={kataSandi}
                    onChange={(e) => setKataSandi(e.target.value)}
                    disabled={proses || !konfigurasiLengkap}
                    className="pr-12"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setTampilSandi((l) => !l)}
                    aria-label={tampilSandi ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={tampilSandi}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-kontrol text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
                  >
                    {tampilSandi ? (
                      <IkonMataTertutup className="h-5 w-5" />
                    ) : (
                      <IkonMata className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </Field>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                memuat={proses}
                disabled={!konfigurasiLengkap}
              >
                {proses ? 'Memeriksa…' : 'Masuk'}
              </Button>
            </form>
          </section>

          <p className="mt-5 text-center text-xs leading-relaxed text-slate-500">
            Lupa kata sandi? Hubungi Admin IT.
            <br />
            Setelah masuk, pilih nama petugas yang sedang bertugas.
          </p>
        </div>
      </main>
      <footer className="px-4 pb-5 text-center text-[11px] text-slate-400">
        Instalasi Sterilisasi Sentral (CSSD) · RSUD Aji Muhammad Idris
      </footer>
    </div>
  )
}

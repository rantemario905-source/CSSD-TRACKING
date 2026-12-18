/**
 * ==========================================================================
 * ProtectedRoute — Penjaga rute berbasis peran
 * --------------------------------------------------------------------------
 * - Belum login      → /login (rute asal diingat)
 * - Profil gagal     → kartu pemulihan (coba lagi / keluar)
 * - Peran tidak cocok→ layar Akses Ditolak
 * ==========================================================================
 */
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { Alert, Button, LayarMemuat } from './ui/index.js'

function KartuPusat({ children }) {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-slate-50 p-4">
      <section className="kartu w-full max-w-md p-5 sm:p-6">{children}</section>
    </main>
  )
}

export default function ProtectedRoute({ peran, children }) {
  const { sesi, profil, memuat, galat, muatProfil, keluar } = useAuth()
  const lokasi = useLocation()

  if (memuat) return <LayarMemuat pesan="Memeriksa sesi…" />

  if (!sesi) {
    return <Navigate to="/login" replace state={{ dari: lokasi.pathname + lokasi.search }} />
  }

  if (!profil) {
    return (
      <KartuPusat>
        <Alert variant="bahaya" title="Profil gagal dimuat">
          {galat || 'Profil akun tidak ditemukan. Hubungi Admin IT.'}
        </Alert>
        <p className="mt-3 text-[13px] leading-relaxed text-slate-600">
          Periksa koneksi internet, lalu tekan <strong>Coba lagi</strong>. Bila masih gagal, keluar
          lalu login kembali.
        </p>
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="sekunder" onClick={() => keluar()}>
            Keluar
          </Button>
          <Button onClick={() => muatProfil()}>Coba lagi</Button>
        </div>
      </KartuPusat>
    )
  }

  const daftarPeran = Array.isArray(peran) ? peran : peran ? [peran] : []
  if (daftarPeran.length > 0 && !daftarPeran.includes(profil.role)) {
    return (
      <KartuPusat>
        <h1 className="text-lg font-bold text-slate-900">Akses Ditolak</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Akun <strong>{profil.nama}</strong> tidak memiliki hak untuk membuka halaman ini.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-kontrol bg-aksen px-4 py-2.5 text-sm font-semibold text-white hover:bg-aksen-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen focus-visible:ring-offset-2"
          >
            Kembali ke Beranda
          </Link>
          <Button variant="sekunder" onClick={() => keluar()}>
            Keluar
          </Button>
        </div>
      </KartuPusat>
    )
  }

  return children
}

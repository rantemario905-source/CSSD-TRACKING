/**
 * ==========================================================================
 * AppShell — kerangka aplikasi setelah login
 * --------------------------------------------------------------------------
 * Desktop : sidebar tetap 220 px
 * Mobile  : navigasi bawah (CSSD: Scan · Papan · Batch · Laporan;
 *           unit: Beranda · Proses · Papan)
 * ==========================================================================
 */
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePetugas } from '../context/PetugasContext.jsx'
import ModalPilihPetugas from './ModalPilihPetugas.jsx'
import {
  Button,
  IkonBatch,
  IkonBeranda,
  IkonDowntime,
  IkonKelola,
  IkonKeluar,
  IkonLaporan,
  IkonPapan,
  IkonScan,
} from './ui/index.js'

const MENU_CSSD = [
  { ke: '/', label: 'Beranda', ikon: IkonBeranda, akhir: true },
  { ke: '/proses', label: 'Proses', ikon: IkonScan },
  { ke: '/papan', label: 'Papan Status', ikon: IkonPapan },
  { ke: '/batch', label: 'Batch', ikon: IkonBatch },
  { ke: '/downtime', label: 'Downtime', ikon: IkonDowntime },
  { ke: '/laporan', label: 'Laporan', ikon: IkonLaporan },
  { ke: '/kelola', label: 'Kelola', ikon: IkonKelola },
]

const MENU_UNIT = [
  { ke: '/', label: 'Beranda', ikon: IkonBeranda, akhir: true },
  { ke: '/proses', label: 'Proses', ikon: IkonScan },
  { ke: '/papan', label: 'Papan Status', ikon: IkonPapan },
]

const NAV_BAWAH_CSSD = [
  { ke: '/proses', label: 'Scan', ikon: IkonScan },
  { ke: '/papan', label: 'Papan', ikon: IkonPapan },
  { ke: '/batch', label: 'Batch', ikon: IkonBatch },
  { ke: '/laporan', label: 'Laporan', ikon: IkonLaporan },
]

const NAV_BAWAH_UNIT = [
  { ke: '/', label: 'Beranda', ikon: IkonBeranda, akhir: true },
  { ke: '/proses', label: 'Proses', ikon: IkonScan },
  { ke: '/papan', label: 'Papan', ikon: IkonPapan },
]

function Logo() {
  return (
    <img
      src={`${import.meta.env.BASE_URL}favicon.svg`}
      alt=""
      width="32"
      height="32"
      className="h-8 w-8 shrink-0 rounded-lg"
    />
  )
}

function TautanSidebar({ item, onKlik }) {
  const Ikon = item.ikon
  return (
    <NavLink
      to={item.ke}
      end={item.akhir}
      onClick={onKlik}
      className={({ isActive }) =>
        `flex min-h-[44px] items-center gap-2.5 rounded-kontrol px-3 py-2 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen ${
          isActive
            ? 'bg-aksen-50 text-aksen-700 ring-1 ring-inset ring-aksen-100'
            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
        }`
      }
    >
      <Ikon className="h-[18px] w-[18px] shrink-0" />
      <span className="truncate">{item.label}</span>
    </NavLink>
  )
}

function NavigasiBawah({ menu }) {
  const kolom = menu.length >= 4 ? 'grid-cols-4' : 'grid-cols-3'
  return (
    <nav
      aria-label="Navigasi utama"
      className="tanpa-cetak fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden"
    >
      <div
        className={`mx-auto grid max-w-md ${kolom} gap-1 px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1.5`}
      >
        {menu.map((item) => {
          const Ikon = item.ikon
          return (
            <NavLink
              key={item.ke}
              to={item.ke}
              end={item.akhir}
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-kontrol px-1 py-1 text-[10px] font-bold leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen ${
                  isActive ? 'text-aksen-700' : 'text-slate-500 active:bg-slate-50'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-10 items-center justify-center rounded-full ${
                      isActive ? 'bg-aksen-100' : ''
                    }`}
                  >
                    <Ikon className="h-5 w-5" />
                  </span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </>
              )}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}

export default function AppShell() {
  const { profil, apakahStafCssd, keluar } = useAuth()
  const { petugas, bukaPemilih } = usePetugas()
  const [sedangKeluar, setSedangKeluar] = useState(false)

  const menu = apakahStafCssd ? MENU_CSSD : MENU_UNIT
  const menuBawah = apakahStafCssd ? NAV_BAWAH_CSSD : NAV_BAWAH_UNIT
  const namaRuangan = profil?.ruangan_nama || (profil?.role === 'admin' ? 'Admin IT' : 'Tanpa ruangan')

  async function tanganiKeluar() {
    setSedangKeluar(true)
    try {
      await keluar()
    } finally {
      setSedangKeluar(false)
    }
  }

  return (
    <div className="min-h-[100dvh] bg-slate-50">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-kontrol focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:text-aksen-700 focus:shadow-lg"
      >
        Lewati ke konten
      </a>

      <aside
        className="tanpa-cetak fixed inset-y-0 left-0 z-30 hidden w-[220px] flex-col border-r border-slate-200 bg-white lg:flex"
        aria-label="Menu aplikasi"
      >
        <div className="flex min-h-16 items-center gap-2.5 border-b border-slate-200 px-4">
          <Logo />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-extrabold tracking-tight text-slate-900">
              CSSD Tracing
            </p>
            <p className="truncate text-[10px] text-slate-500">RSUD Aji Muhammad Idris</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3">
          <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            {apakahStafCssd ? 'Operasional CSSD' : 'Ruang Perawatan'}
          </p>
          <div className="space-y-0.5">
            {menu.map((item) => (
              <TautanSidebar key={item.ke} item={item} />
            ))}
          </div>
        </nav>

        <div className="border-t border-slate-200 px-4 py-3">
          <p className="truncate text-xs font-semibold text-slate-600">{namaRuangan}</p>
          <p className="mt-0.5 truncate text-[11px] text-slate-400">CSSD Tracing v1.0</p>
        </div>
      </aside>

      <div className="lg:pl-[220px]">
        <header className="tanpa-cetak sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <Logo />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-extrabold tracking-tight text-slate-900">
                  CSSD Tracing
                </p>
                <p className="truncate text-[10px] text-slate-500">{namaRuangan}</p>
              </div>
            </div>

            <p className="hidden min-w-0 truncate text-sm font-bold text-slate-800 lg:block">
              {namaRuangan}
            </p>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={bukaPemilih}
                className={`flex min-h-[44px] max-w-[10.5rem] items-center gap-2 rounded-kontrol border px-2.5 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen ${
                  petugas
                    ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
                aria-label={petugas ? `Petugas: ${petugas.nama}. Ganti petugas` : 'Pilih petugas'}
              >
                <span className="min-w-0">
                  <span className="block text-[9px] font-bold uppercase tracking-wide text-slate-400">
                    Petugas
                  </span>
                  <span className="block truncate text-xs font-semibold">
                    {petugas?.nama || 'Pilih petugas'}
                  </span>
                </span>
              </button>

              <Button
                variant="hantu"
                size="sm"
                onClick={tanganiKeluar}
                memuat={sedangKeluar}
                aria-label="Keluar dari akun"
                className="px-2.5"
              >
                <IkonKeluar className="h-5 w-5" />
                <span className="hidden sm:inline">Keluar</span>
              </Button>
            </div>
          </div>
        </header>

        <main id="konten" className="mx-auto w-full max-w-6xl px-3 pb-navigasi pt-4 sm:px-6 sm:pt-5 lg:pb-10">
          <Outlet />
        </main>
      </div>

      <NavigasiBawah menu={menuBawah} />
      <ModalPilihPetugas />
    </div>
  )
}

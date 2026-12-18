/**
 * ==========================================================================
 * Router Utama CSSD Tracing
 * --------------------------------------------------------------------------
 * Semua peran : /login, /, /proses, /papan
 * CSSD/Admin  : /batch, /downtime, /laporan, /kelola, /cetak/label/:id,
 *               /cetak/putaran/:id (halaman cetak dimuat dinamis)
 * Halaman cetak berdiri sendiri tanpa kerangka aplikasi (tanpa sidebar).
 * ==========================================================================
 */
import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import { Alert, LayarMemuat } from './components/ui/index.js'
import { konfigurasiLengkap } from './utils/supabaseClient.js'
import Beranda from './pages/Beranda.jsx'
import Login from './pages/Login.jsx'
import Proses from './pages/Proses.jsx'
import Papan from './pages/Papan.jsx'
import Batch from './pages/Batch.jsx'
import Downtime from './pages/Downtime.jsx'
import Laporan from './pages/Laporan.jsx'
import Kelola from './pages/Kelola.jsx'
import NotFound from './pages/NotFound.jsx'

const CetakLabel = lazy(() => import('./pages/CetakLabel.jsx'))
const CetakPutaran = lazy(() => import('./pages/CetakPutaran.jsx'))

const PERAN_CSSD = ['cssd', 'admin']

function basenameAplikasi() {
  const dasar = import.meta.env.BASE_URL || '/'
  const tanpaGaris = dasar.replace(/\/+$/, '')
  return tanpaGaris || '/'
}

function LayarKonfigurasi() {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-slate-50 p-4">
      <section className="kartu w-full max-w-md p-6">
        <h1 className="text-lg font-extrabold tracking-tight text-slate-900">CSSD Tracing</h1>
        <p className="mt-0.5 text-sm text-slate-500">RSUD Aji Muhammad Idris</p>
        <Alert variant="peringatan" title="Konfigurasi aplikasi belum lengkap" className="mt-4">
          Variabel lingkungan <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
          <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> belum diisi saat aplikasi
          dibangun. Hubungi Admin IT untuk melengkapi konfigurasi.
        </Alert>
      </section>
    </main>
  )
}

export default function App() {
  if (!konfigurasiLengkap) return <LayarKonfigurasi />

  return (
    <BrowserRouter basename={basenameAplikasi()}>
      <Suspense fallback={<LayarMemuat pesan="Memuat halaman…" />}>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            path="/cetak/label/:id"
            element={
              <ProtectedRoute peran={PERAN_CSSD}>
                <CetakLabel />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cetak/putaran/:id"
            element={
              <ProtectedRoute peran={PERAN_CSSD}>
                <CetakPutaran />
              </ProtectedRoute>
            }
          />

          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Beranda />} />
            <Route path="proses" element={<Proses />} />
            <Route path="papan" element={<Papan />} />
            <Route
              path="batch"
              element={
                <ProtectedRoute peran={PERAN_CSSD}>
                  <Batch />
                </ProtectedRoute>
              }
            />
            <Route
              path="downtime"
              element={
                <ProtectedRoute peran={PERAN_CSSD}>
                  <Downtime />
                </ProtectedRoute>
              }
            />
            <Route
              path="laporan"
              element={
                <ProtectedRoute peran={PERAN_CSSD}>
                  <Laporan />
                </ProtectedRoute>
              }
            />
            <Route
              path="kelola"
              element={
                <ProtectedRoute peran={PERAN_CSSD}>
                  <Kelola />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

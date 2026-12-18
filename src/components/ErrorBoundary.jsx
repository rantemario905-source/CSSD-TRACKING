/**
 * ==========================================================================
 * Error Boundary — mencegah layar putih saat halaman gagal dirender
 * Menangkap error render/lifecycle lalu menampilkan pemulihan yang ramah.
 * ==========================================================================
 */
import { Component } from 'react'
import Button from './ui/Button.jsx'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { galat: null }
    this.muatUlang = this.muatUlang.bind(this)
    this.kembaliKeBeranda = this.kembaliKeBeranda.bind(this)
  }

  static getDerivedStateFromError(galat) {
    return { galat }
  }

  componentDidCatch(galat, info) {
    console.error('[CSSD Tracing] Halaman gagal dirender:', galat, info?.componentStack)
  }

  muatUlang() {
    try {
      window.location.reload()
    } catch {
      /* abaikan */
    }
  }

  kembaliKeBeranda() {
    try {
      window.location.assign(import.meta.env.BASE_URL || '/')
    } catch {
      /* abaikan */
    }
  }

  render() {
    const { galat } = this.state
    if (!galat) return this.props.children

    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-slate-50 p-4">
        <section className="kartu w-full max-w-md p-6 text-center" role="alert">
          <h1 className="text-lg font-bold text-slate-900">Terjadi kesalahan</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Halaman ini mengalami gangguan. Muat ulang halaman; bila masih terjadi, hubungi Admin
            IT.
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
            <Button variant="sekunder" onClick={this.kembaliKeBeranda}>
              Kembali ke beranda
            </Button>
            <Button onClick={this.muatUlang}>Muat ulang</Button>
          </div>
          {galat?.message && (
            <details className="mt-4 text-left">
              <summary className="cursor-pointer text-xs font-semibold text-slate-500">
                Detail teknis
              </summary>
              <p className="mt-1 break-words rounded-kontrol bg-slate-50 px-2.5 py-2 font-mono text-[11px] leading-relaxed text-slate-500">
                {String(galat.message)}
              </p>
            </details>
          )}
        </section>
      </main>
    )
  }
}

/** Halaman 404 di dalam kerangka aplikasi. */
import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="kartu mx-auto mt-6 max-w-md p-6 text-center">
      <p className="angka text-4xl font-extrabold text-aksen-200">404</p>
      <h1 className="mt-2 text-lg font-bold text-slate-900">Halaman tidak ditemukan</h1>
      <p className="mt-1 text-sm leading-relaxed text-slate-500">
        Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
      </p>
      <Link
        to="/"
        className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-kontrol bg-aksen px-4 py-2.5 text-sm font-semibold text-white hover:bg-aksen-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen focus-visible:ring-offset-2"
      >
        Kembali ke Beranda
      </Link>
    </section>
  )
}

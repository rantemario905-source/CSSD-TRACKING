/** Keadaan memuat satu halaman penuh & keadaan kosong untuk daftar/tabel. */
import Spinner from './Spinner.jsx'

export function LayarMemuat({ pesan = 'Memuat data…' }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-slate-500" role="status" aria-live="polite">
      <Spinner className="h-6 w-6" label={pesan} />
    </div>
  )
}

export function KeadaanKosong({ judul = 'Belum ada data', pesan, aksi }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <p className="text-sm font-semibold text-slate-700">{judul}</p>
      {pesan && <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">{pesan}</p>}
      {aksi && <div className="mt-4">{aksi}</div>}
    </div>
  )
}

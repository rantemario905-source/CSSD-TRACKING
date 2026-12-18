/** Label status kecil dengan titik status (netral + satu warna aksen). */
const VARIASI = {
  netral: 'bg-slate-100 text-slate-700',
  proses: 'bg-aksen-50 text-aksen-700',
  selesai: 'bg-green-50 text-green-700',
  bahaya: 'bg-red-50 text-red-700',
  peringatan: 'bg-amber-50 text-amber-800',
}

export default function Badge({ variant = 'netral', dot = false, className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${
        VARIASI[variant] ?? VARIASI.netral
      } ${className}`}
    >
      {dot && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  )
}

/** Kotak notifikasi dengan ikon garis (tanpa emoji). */
import { IkonCentang, IkonInfo, IkonSegitiga, IkonSilang } from './Ikon.jsx'

const VARIASI = {
  sukses: {
    wadah: 'border-green-200 bg-green-50 text-green-900',
    ikon: IkonCentang,
    warna: 'text-green-700',
    role: 'status',
  },
  bahaya: {
    wadah: 'border-red-200 bg-red-50 text-red-900',
    ikon: IkonSilang,
    warna: 'text-red-700',
    role: 'alert',
  },
  peringatan: {
    wadah: 'border-amber-200 bg-amber-50 text-amber-900',
    ikon: IkonSegitiga,
    warna: 'text-amber-700',
    role: 'status',
  },
  info: {
    wadah: 'border-aksen-200 bg-aksen-50 text-aksen-900',
    ikon: IkonInfo,
    warna: 'text-aksen-700',
    role: 'status',
  },
}

export default function Alert({ variant = 'info', title, children, className = '' }) {
  const v = VARIASI[variant] ?? VARIASI.info
  const Ikon = v.ikon
  return (
    <div
      role={v.role}
      aria-live={v.role === 'alert' ? 'assertive' : 'polite'}
      className={`flex items-start gap-2.5 rounded-kontrol border px-3.5 py-3 text-[13px] leading-relaxed sm:text-sm ${v.wadah} ${className}`}
    >
      <Ikon className={`mt-0.5 h-5 w-5 shrink-0 ${v.warna}`} />
      <div className="min-w-0 break-words">
        {title && <p className="font-semibold">{title}</p>}
        {typeof children === 'string' ? <p>{children}</p> : children}
      </div>
    </div>
  )
}

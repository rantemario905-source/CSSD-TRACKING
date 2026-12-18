/**
 * Tombol baku aplikasi.
 * Selalu minimal 44px tinggi (target sentuh), fokus terlihat, tanpa animasi berlebih.
 */
const VARIASI = {
  utama: 'bg-aksen text-white hover:bg-aksen-600 active:bg-aksen-700',
  sekunder: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100',
  hantu: 'bg-transparent text-slate-600 hover:bg-slate-100 active:bg-slate-200',
  bahaya: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800',
  bahayaLembut: 'bg-red-50 text-red-700 hover:bg-red-100 active:bg-red-200',
}

const UKURAN = {
  sm: 'min-h-[44px] px-3 py-2 text-xs rounded-kontrol',
  md: 'min-h-[44px] px-4 py-2.5 text-sm rounded-kontrol',
  lg: 'min-h-[48px] px-5 py-3 text-sm rounded-kontrol',
}

const DASAR =
  'inline-flex min-w-0 select-none items-center justify-center gap-2 text-center font-semibold leading-tight ' +
  'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen ' +
  'focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

export default function Button({
  variant = 'utama',
  size = 'md',
  className = '',
  disabled = false,
  memuat = false,
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || memuat}
      className={`${DASAR} ${VARIASI[variant] ?? VARIASI.utama} ${UKURAN[size] ?? UKURAN.md} ${className}`}
      {...props}
    >
      {memuat && (
        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z" />
        </svg>
      )}
      {children}
    </button>
  )
}

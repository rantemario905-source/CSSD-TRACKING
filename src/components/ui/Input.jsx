/** Kontrol form baku: Field (label + pesan), Input, Select, Textarea. */

const KELAS_KONTROL =
  'block w-full min-h-[44px] rounded-kontrol border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 ' +
  'placeholder:text-slate-400 focus:border-aksen focus:outline-none focus:ring-2 focus:ring-aksen/25 ' +
  'disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 sm:text-sm'

export function Field({ label, htmlFor, hint, galat, wajib = false, className = '', children }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-semibold text-slate-700">
          {label}
          {wajib && (
            <span className="ml-0.5 text-red-600" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      {hint && !galat && (
        <p id={htmlFor ? `${htmlFor}-hint` : undefined} className="mt-1 text-xs leading-relaxed text-slate-500">
          {hint}
        </p>
      )}
      {galat && (
        <p id={htmlFor ? `${htmlFor}-galat` : undefined} className="mt-1 text-xs font-medium text-red-600" role="alert">
          {galat}
        </p>
      )}
    </div>
  )
}

export function Input({ className = '', ...props }) {
  return <input className={`${KELAS_KONTROL} ${className}`} {...props} />
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={`${KELAS_KONTROL} pr-8 ${className}`} {...props}>
      {children}
    </select>
  )
}

export function Textarea({ rows = 3, className = '', ...props }) {
  return <textarea rows={rows} className={`${KELAS_KONTROL} ${className}`} {...props} />
}

/**
 * Dialog modal baku: fokus terkurung, Escape menutup (bila onTutup ada),
 * scroll halaman terkunci, overscroll tidak merambat.
 */
import { useEffect, useId, useRef } from 'react'
import { IkonTutup } from './Ikon.jsx'

const FOKUS_ABAIKAN = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function Modal({ terbuka, onTutup, judul, children, lebar = 'max-w-lg' }) {
  const idJudul = useId()
  const panelRef = useRef(null)
  const onTutupRef = useRef(onTutup)
  onTutupRef.current = onTutup

  useEffect(() => {
    if (!terbuka) return undefined
    const sebelumnya = document.activeElement
    const overflowLama = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const fokusPertama = () => {
      const panel = panelRef.current
      if (!panel) return
      const daftar = panel.querySelectorAll(FOKUS_ABAIKAN)
      if (daftar.length > 0) daftar[0].focus()
      else {
        panel.setAttribute('tabindex', '-1')
        panel.focus()
      }
    }
    const timer = window.setTimeout(fokusPertama, 0)

    const tanganiTombol = (event) => {
      if (event.key === 'Escape' && onTutupRef.current) {
        event.preventDefault()
        onTutupRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const daftar = Array.from(panel.querySelectorAll(FOKUS_ABAIKAN)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      )
      if (daftar.length === 0) {
        event.preventDefault()
        return
      }
      const pertama = daftar[0]
      const terakhir = daftar[daftar.length - 1]
      if (event.shiftKey && document.activeElement === pertama) {
        event.preventDefault()
        terakhir.focus()
      } else if (!event.shiftKey && document.activeElement === terakhir) {
        event.preventDefault()
        pertama.focus()
      }
    }

    document.addEventListener('keydown', tanganiTombol)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('keydown', tanganiTombol)
      document.body.style.overflow = overflowLama
      if (sebelumnya instanceof HTMLElement && document.contains(sebelumnya)) sebelumnya.focus()
    }
  }, [terbuka])

  if (!terbuka) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && onTutup) onTutup()
      }}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        className={`max-h-[92dvh] w-full ${lebar} overflow-y-auto overscroll-contain rounded-t-kartu bg-white shadow-xl sm:max-h-[90dvh] sm:rounded-kartu`}
      >
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <h2 id={idJudul} className="min-w-0 text-base font-bold text-slate-900">
              {judul}
            </h2>
            {onTutup && (
              <button
                type="button"
                onClick={onTutup}
                aria-label="Tutup"
                className="-mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-kontrol text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen"
              >
                <IkonTutup />
              </button>
            )}
          </div>
        </div>
        <div className="px-4 py-4 sm:px-5">{children}</div>
      </div>
    </div>
  )
}

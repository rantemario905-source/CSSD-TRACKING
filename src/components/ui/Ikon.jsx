/** Ikon SVG garis (stroke 1.5) — tanpa emoji. Semua dekoratif: aria-hidden. */
function Svg({ children, className = 'h-5 w-5', ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

export function IkonBeranda(props) {
  return (
    <Svg {...props}>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.5 20v-5.5h5V20" />
    </Svg>
  )
}

export function IkonScan(props) {
  return (
    <Svg {...props}>
      <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8" />
      <path d="M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8" />
      <path d="M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16" />
      <path d="M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
      <path d="M4 12h16" />
    </Svg>
  )
}

export function IkonPapan(props) {
  return (
    <Svg {...props}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 9h8" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </Svg>
  )
}

export function IkonBatch(props) {
  return (
    <Svg {...props}>
      <path d="M12 3.5 20 8l-8 4.5L4 8l8-4.5Z" />
      <path d="m4 12 8 4.5 8-4.5" />
      <path d="m4 16 8 4.5 8-4.5" />
    </Svg>
  )
}

export function IkonLaporan(props) {
  return (
    <Svg {...props}>
      <path d="M6.5 3.5h8L19 8v12.5H6.5z" />
      <path d="M14 3.5V8h5" />
      <path d="M9.5 12.5h6" />
      <path d="M9.5 16h6" />
    </Svg>
  )
}

export function IkonDowntime(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Svg>
  )
}

export function IkonKelola(props) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19.5c.5-3 2.6-4.5 5.5-4.5s5 1.5 5.5 4.5" />
      <path d="M16 5.8a3 3 0 0 1 0 5.4" />
      <path d="M17.5 15.2c1.6.5 2.6 1.9 3 4.3" />
    </Svg>
  )
}

export function IkonKeluar(props) {
  return (
    <Svg {...props}>
      <path d="M14 4.5H6.5v15H14" />
      <path d="M10.5 12h9" />
      <path d="m16 8.5 3.5 3.5L16 15.5" />
    </Svg>
  )
}

export function IkonTutup(props) {
  return (
    <Svg {...props}>
      <path d="M6 6l12 12" />
      <path d="M18 6 6 18" />
    </Svg>
  )
}

export function IkonCentang(props) {
  return (
    <Svg {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Svg>
  )
}

export function IkonSegitiga(props) {
  return (
    <Svg {...props}>
      <path d="M12 4.5 21 19.5H3L12 4.5Z" />
      <path d="M12 10v4" />
      <path d="M12 16.8h.01" />
    </Svg>
  )
}

export function IkonInfo(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5" />
      <path d="M12 7.8h.01" />
    </Svg>
  )
}

export function IkonSilang(props) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m9 9 6 6" />
      <path d="m15 9-6 6" />
    </Svg>
  )
}

export function IkonCari(props) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </Svg>
  )
}

export function IkonPlus(props) {
  return (
    <Svg {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </Svg>
  )
}

export function IkonCetak(props) {
  return (
    <Svg {...props}>
      <path d="M7 8V4h10v4" />
      <rect x="4" y="8" width="16" height="9" rx="1.5" />
      <path d="M7 14h10v6H7z" />
    </Svg>
  )
}

export function IkonKamera(props) {
  return (
    <Svg {...props}>
      <path d="M4 8.5h3l1.5-2h7l1.5 2h3v10H4z" />
      <circle cx="12" cy="13.5" r="3" />
    </Svg>
  )
}

export function IkonEdit(props) {
  return (
    <Svg {...props}>
      <path d="M4 20h4l10.5-10.5-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </Svg>
  )
}

export function IkonHapus(props) {
  return (
    <Svg {...props}>
      <path d="M4.5 7h15" />
      <path d="M9.5 7V4.5h5V7" />
      <path d="M6.5 7 7.5 20h9l1-13" />
    </Svg>
  )
}

export function IkonMata(props) {
  return (
    <Svg {...props}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Svg>
  )
}

export function IkonMataTertutup(props) {
  return (
    <Svg {...props}>
      <path d="M4 4l16 16" />
      <path d="M9.5 5.9A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a15 15 0 0 1-2.6 3.4" />
      <path d="M6.2 7.7A15.5 15.5 0 0 0 2.5 12S6 18.5 12 18.5c1.2 0 2.3-.2 3.3-.6" />
      <path d="M10 10a3 3 0 0 0 4 4" />
    </Svg>
  )
}

export function IkonSegarkan(props) {
  return (
    <Svg {...props}>
      <path d="M19.5 12a7.5 7.5 0 0 1-13 5.1" />
      <path d="M4.5 12a7.5 7.5 0 0 1 13-5.1" />
      <path d="M17.5 3.5v3.5H14" />
      <path d="M6.5 20.5V17H10" />
    </Svg>
  )
}

export function IkonChevronKanan(props) {
  return (
    <Svg {...props}>
      <path d="m9 5.5 6.5 6.5L9 18.5" />
    </Svg>
  )
}

export function IkonDokumen(props) {
  return (
    <Svg {...props}>
      <path d="M6.5 3.5h8L19 8v12.5H6.5z" />
      <path d="M14 3.5V8h5" />
    </Svg>
  )
}

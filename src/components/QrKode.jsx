/**
 * QR code sebagai data URL (tanpa dependensi komponen berat).
 * Dipakai pada label stiker dan lembar putaran.
 */
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function QrKode({ teks, ukuran = 128, className = '', alt }) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    let aktif = true
    if (!teks) {
      setUrl('')
      return undefined
    }
    QRCode.toDataURL(teks, {
      width: Math.max(ukuran, 96) * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((hasil) => {
        if (aktif) setUrl(hasil)
      })
      .catch(() => {
        if (aktif) setUrl('')
      })
    return () => {
      aktif = false
    }
  }, [teks, ukuran])

  if (!url) {
    return (
      <span
        className={`inline-flex items-center justify-center bg-slate-100 text-[9px] text-slate-400 ${className}`}
        style={{ width: ukuran, height: ukuran }}
        aria-hidden="true"
      >
        QR
      </span>
    )
  }

  return (
    <img
      src={url}
      width={ukuran}
      height={ukuran}
      alt={alt || `Kode QR ${teks}`}
      className={className}
      style={{ width: ukuran, height: ukuran }}
    />
  )
}

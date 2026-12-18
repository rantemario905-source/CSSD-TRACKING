/**
 * Pemindai QR memakai kamera belakang.
 * html5-qrcode dimuat dinamis agar tidak membebani bundle awal.
 */
import { useEffect, useRef, useState } from 'react'
import { Alert, Spinner } from './ui/index.js'

const ID_ELEMEN = 'pembaca-qr-cssd'

function pesanKamera(err) {
  const nama = err?.name || ''
  if (nama === 'NotAllowedError' || /permission/i.test(err?.message || '')) {
    return 'Izin kamera ditolak. Izinkan akses kamera di pengaturan browser, lalu coba lagi.'
  }
  if (nama === 'NotFoundError' || /no camera|not found/i.test(err?.message || '')) {
    return 'Kamera tidak ditemukan. Gunakan input kode manual.'
  }
  if (nama === 'NotReadableError' || /in use/i.test(err?.message || '')) {
    return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.'
  }
  return 'Kamera tidak dapat dibuka. Gunakan input kode manual.'
}

export default function ScanKamera({ onHasil }) {
  const [galat, setGalat] = useState(null)
  const [siap, setSiap] = useState(false)
  const refHasil = useRef(onHasil)
  refHasil.current = onHasil

  useEffect(() => {
    let dibatalkan = false
    let pemindai = null
    let sudahTerbaca = false

    async function mulai() {
      try {
        const { Html5Qrcode } = await import('html5-qrcode')
        if (dibatalkan) return
        pemindai = new Html5Qrcode(ID_ELEMEN, { verbose: false })
        await pemindai.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: (lebar, tinggi) => {
              const sisi = Math.floor(Math.min(lebar, tinggi) * 0.72)
              return { width: Math.max(160, sisi), height: Math.max(160, sisi) }
            },
          },
          (teks) => {
            if (sudahTerbaca) return
            sudahTerbaca = true
            refHasil.current?.(teks)
          },
          () => {
            /* frame tanpa QR: abaikan */
          },
        )
        if (dibatalkan) {
          await pemindai.stop().catch(() => {})
          pemindai.clear()
          return
        }
        setSiap(true)
      } catch (err) {
        if (!dibatalkan) setGalat(pesanKamera(err))
      }
    }

    mulai()

    return () => {
      dibatalkan = true
      const alat = pemindai
      pemindai = null
      if (!alat) return
      Promise.resolve()
        .then(() => alat.stop())
        .catch(() => {})
        .finally(() => {
          try {
            alat.clear()
          } catch {
            /* elemen sudah dilepas */
          }
        })
    }
  }, [])

  return (
    <div>
      <div
        id={ID_ELEMEN}
        className="mx-auto w-full max-w-sm overflow-hidden rounded-kartu border border-slate-200 bg-slate-900 [&_video]:!w-full"
        style={{ minHeight: 240 }}
      />

      {!siap && !galat && (
        <div className="mt-3 flex justify-center">
          <Spinner label="Menyiapkan kamera…" />
        </div>
      )}

      {galat && (
        <Alert variant="peringatan" title="Kamera tidak tersedia" className="mt-3">
          {galat}
        </Alert>
      )}

      <p className="mt-3 text-center text-xs leading-relaxed text-slate-500">
        Arahkan kamera ke QR pada label kemasan. Pencahayaan cukup dan jarak ±15 cm.
      </p>
    </div>
  )
}

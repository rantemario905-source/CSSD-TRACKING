/**
 * Riwayat catatan tahap sebuah putaran (terbaru di atas).
 * Dipakai di detail Proses dan detail Papan Status.
 */
import { formatTanggalWaktu, teksChecklist } from '../utils/format.js'
import { ringkasMeta } from '../utils/putaran.js'
import { labelTahapPanjang } from '../utils/tahap.js'

export default function DaftarRiwayat({ riwayat }) {
  if (!riwayat?.length) {
    return <p className="px-4 py-4 text-sm text-slate-500">Belum ada catatan tahap.</p>
  }

  return (
    <ol className="divide-y divide-slate-100">
      {riwayat.map((e, idx) => {
        const meta = e.meta && typeof e.meta === 'object' ? e.meta : {}
        const ringkas = ringkasMeta(meta)
        const checklist = teksChecklist(meta.checklist)
        return (
          <li key={e.id} className="flex gap-2.5 px-4 py-3">
            <span
              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                idx === 0 ? 'bg-aksen' : 'bg-slate-300'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p className="text-[13px] font-semibold text-slate-800">
                  {e.tahap?.nama || labelTahapPanjang(e.tahap_kode)}
                </p>
                <p className="angka text-[11px] text-slate-500">{formatTanggalWaktu(e.waktu)}</p>
              </div>
              <p className="text-[11px] text-slate-500">
                Petugas: {e.petugas?.nama || 'tidak diketahui'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Checklist: {checklist}
                {ringkas.length > 0 && <> · {ringkas.join(' · ')}</>}
              </p>
              {meta.catatan && (
                <p className="mt-1 whitespace-pre-line rounded-kontrol bg-slate-50 px-2.5 py-1.5 text-xs leading-relaxed text-slate-700">
                  {meta.catatan}
                </p>
              )}
              {meta.foto && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Foto temuan terlampir (lihat di Papan Status).
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Modal pemilih petugas — satu akun ruangan dipakai bersama.
 * Nama yang dipilih menjadi penanggung jawab setiap catatan tahap.
 */
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePetugas } from '../context/PetugasContext.jsx'
import { Alert, Button, IkonCentang, Input, Modal, Spinner } from './ui/index.js'

export default function ModalPilihPetugas() {
  const { profil, apakahStafCssd } = useAuth()
  const {
    daftarPetugas,
    memuatPetugas,
    galatPetugas,
    petugas,
    pilihPetugas,
    muatUlangPetugas,
    pemilihTerbuka,
    tutupPemilih,
  } = usePetugas()
  const [cari, setCari] = useState('')

  const tersaring = useMemo(() => {
    const kata = cari.trim().toLowerCase()
    if (!kata) return daftarPetugas
    return daftarPetugas.filter(
      (p) =>
        p.nama.toLowerCase().includes(kata) ||
        (p.nik || '').toLowerCase().includes(kata) ||
        (p.ruangan?.nama || '').toLowerCase().includes(kata),
    )
  }, [daftarPetugas, cari])

  return (
    <Modal terbuka={pemilihTerbuka} onTutup={tutupPemilih} judul="Pilih Petugas">
      <p className="text-[13px] leading-relaxed text-slate-600">
        Akun ini dipakai bersama. Pilih nama Anda agar setiap catatan tahap tercatat atas nama
        petugas yang benar.
      </p>

      {memuatPetugas && (
        <div className="mt-4 flex justify-center py-6">
          <Spinner label="Memuat daftar petugas…" />
        </div>
      )}

      {galatPetugas && (
        <div className="mt-4">
          <Alert variant="bahaya" title="Daftar petugas gagal dimuat">
            {galatPetugas}
          </Alert>
          <Button variant="sekunder" className="mt-3" onClick={muatUlangPetugas}>
            Coba lagi
          </Button>
        </div>
      )}

      {!memuatPetugas && !galatPetugas && daftarPetugas.length === 0 && (
        <div className="mt-4">
          <Alert variant="peringatan" title="Belum ada petugas aktif">
            {apakahStafCssd
              ? 'Tambahkan nama petugas terlebih dahulu melalui menu Kelola.'
              : 'Hubungi petugas CSSD untuk mendaftarkan nama Anda.'}
          </Alert>
          {apakahStafCssd && (
            <Link
              to="/kelola?tab=petugas"
              onClick={tutupPemilih}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-kontrol bg-aksen px-4 py-2.5 text-sm font-semibold text-white hover:bg-aksen-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen focus-visible:ring-offset-2"
            >
              Buka Kelola Petugas
            </Link>
          )}
        </div>
      )}

      {!memuatPetugas && daftarPetugas.length > 6 && (
        <div className="mt-4">
          <Input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama, NIK, atau ruangan"
            aria-label="Cari petugas"
            autoComplete="off"
          />
        </div>
      )}

      {!memuatPetugas && !galatPetugas && daftarPetugas.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {tersaring.map((p) => {
            const terpilih = petugas?.id === p.id
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => pilihPetugas(p.id)}
                  aria-pressed={terpilih}
                  className={`flex min-h-[48px] w-full items-center gap-3 rounded-kontrol border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aksen ${
                    terpilih
                      ? 'border-aksen bg-aksen-50 text-aksen-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.nama}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {[p.nik ? `NIK ${p.nik}` : null, p.ruangan?.nama]
                        .filter(Boolean)
                        .join(' · ') || 'Tanpa keterangan'}
                    </span>
                  </span>
                  {terpilih && <IkonCentang className="h-5 w-5 shrink-0 text-aksen" />}
                </button>
              </li>
            )
          })}
          {tersaring.length === 0 && (
            <li className="py-4 text-center text-sm text-slate-500">Nama tidak ditemukan.</li>
          )}
        </ul>
      )}

      {profil?.role === 'admin' && daftarPetugas.length > 0 && (
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          Admin dapat memilih petugas ruangan mana pun. Untuk pekerjaan CSSD, pilih petugas CSSD.
        </p>
      )}

      <div className="mt-5 flex justify-end">
        <Button variant="sekunder" onClick={tutupPemilih}>
          Pilih nanti
        </Button>
      </div>
    </Modal>
  )
}

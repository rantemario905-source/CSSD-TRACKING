/**
 * ==========================================================================
 * PetugasContext — Petugas terpilih (diingat per perangkat)
 * --------------------------------------------------------------------------
 * Satu akun dipakai bersama satu ruangan; setiap orang memilih namanya dari
 * daftar petugas aktif. Pilihan disimpan di localStorage per akun.
 * ==========================================================================
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../utils/supabaseClient.js'
import { useAuth } from './AuthContext.jsx'
import { pesanGalat } from '../utils/galat.js'

const PetugasContext = createContext(null)
const kunciSimpan = (userId) => `cssd_petugas_v1_${userId}`

export function PetugasProvider({ children }) {
  const { profil } = useAuth()
  const [daftar, setDaftar] = useState([])
  const [memuat, setMemuat] = useState(false)
  const [galat, setGalat] = useState(null)
  const [petugasId, setPetugasId] = useState(null)
  const [versi, setVersi] = useState(0)
  const [pemilihTerbuka, setPemilihTerbuka] = useState(false)

  const muatUlang = useCallback(() => setVersi((v) => v + 1), [])
  const bukaPemilih = useCallback(() => setPemilihTerbuka(true), [])
  const tutupPemilih = useCallback(() => setPemilihTerbuka(false), [])

  useEffect(() => {
    if (!supabase || !profil) {
      setDaftar([])
      setPetugasId(null)
      setGalat(null)
      return undefined
    }
    let aktif = true
    setMemuat(true)
    setGalat(null)

    supabase
      .from('petugas')
      .select('id, nama, nik, ruangan_id, ruangan(nama, kode)')
      .eq('aktif', true)
      .order('nama')
      .then(({ data, error }) => {
        if (!aktif) return
        if (error) {
          setGalat(pesanGalat(error))
          setDaftar([])
          setPetugasId(null)
          return
        }
        let baris = data || []
        // Akun CSSD hanya memilih petugas ruangan CSSD sendiri
        if (profil.role === 'cssd') {
          baris = baris.filter((p) => p.ruangan_id === profil.ruangan_id)
        }
        setDaftar(baris)
        let tersimpan = null
        try {
          tersimpan = Number(localStorage.getItem(kunciSimpan(profil.id)))
        } catch {
          tersimpan = null
        }
        const cocok = baris.find((p) => p.id === tersimpan)
        setPetugasId(cocok ? cocok.id : null)
      })
      .finally(() => {
        if (aktif) setMemuat(false)
      })

    return () => {
      aktif = false
    }
  }, [profil, versi])

  const pilih = useCallback(
    (id) => {
      const angka = Number(id)
      if (!Number.isFinite(angka)) return
      setPetugasId(angka)
      setPemilihTerbuka(false)
      if (profil) {
        try {
          localStorage.setItem(kunciSimpan(profil.id), String(angka))
        } catch {
          /* penyimpanan lokal tidak tersedia: pilihan tetap berlaku di sesi ini */
        }
      }
    },
    [profil],
  )

  const petugas = useMemo(() => daftar.find((p) => p.id === petugasId) || null, [daftar, petugasId])

  // Satu akun dipakai bersama: wajib memilih nama petugas setelah login.
  useEffect(() => {
    if (!memuat && !galat && daftar.length > 0 && !petugas) setPemilihTerbuka(true)
  }, [memuat, galat, daftar.length, petugas])

  const nilai = useMemo(
    () => ({
      daftarPetugas: daftar,
      memuatPetugas: memuat,
      galatPetugas: galat,
      petugas,
      petugasId,
      pilihPetugas: pilih,
      muatUlangPetugas: muatUlang,
      pemilihTerbuka,
      bukaPemilih,
      tutupPemilih,
      butuhPilihPetugas: !memuat && !galat && daftar.length > 0 && !petugas,
    }),
    [daftar, memuat, galat, petugas, petugasId, pilih, muatUlang, pemilihTerbuka, bukaPemilih, tutupPemilih],
  )

  return <PetugasContext.Provider value={nilai}>{children}</PetugasContext.Provider>
}

export function usePetugas() {
  const konteks = useContext(PetugasContext)
  if (!konteks) throw new Error('usePetugas harus dipakai di dalam <PetugasProvider>')
  return konteks
}

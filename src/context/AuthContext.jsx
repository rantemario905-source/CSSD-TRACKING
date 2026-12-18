/**
 * ==========================================================================
 * AuthContext — Sesi login & profil akun aktif
 * --------------------------------------------------------------------------
 * Sesi didengarkan lewat onAuthStateChange; profil diambil lewat RPC
 * profil_saya() setiap kali user berubah.
 * ==========================================================================
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../utils/supabaseClient.js'
import {
  masuk as masukAuth,
  keluar as keluarAuth,
  ambilProfil,
  ambilSesi,
  dengarkanSesi,
} from '../services/authService.js'

const AuthContext = createContext(null)

function pesanGagalProfil(err) {
  const pesan = err?.message || ''
  if (!pesan) return 'Gagal memuat profil akun.'
  return pesan
}

export function AuthProvider({ children }) {
  const [sesi, setSesi] = useState(null)
  const [profil, setProfil] = useState(null)
  const [memuatSesi, setMemuatSesi] = useState(true)
  const [memuatProfil, setMemuatProfil] = useState(false)
  const [galat, setGalat] = useState(null)

  const userId = sesi?.user?.id ?? null

  useEffect(() => {
    if (!supabase) {
      setMemuatSesi(false)
      return undefined
    }
    let aktif = true
    const langganan = dengarkanSesi((session) => {
      if (aktif) setSesi(session)
    })
    ambilSesi()
      .then((session) => {
        if (!aktif) return
        setSesi(session)
      })
      .catch(() => {
        /* sesi dianggap kosong; pengguna diarahkan ke halaman login */
      })
      .finally(() => {
        if (aktif) setMemuatSesi(false)
      })
    return () => {
      aktif = false
      langganan.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!userId) {
      setProfil(null)
      setGalat(null)
      setMemuatProfil(false)
      return undefined
    }
    let aktif = true
    setMemuatProfil(true)
    setGalat(null)
    ambilProfil()
      .then((data) => {
        if (!aktif) return
        if (!data) {
          setProfil(null)
          setGalat('Akun ini belum terhubung ke ruangan aktif. Hubungi Admin IT.')
        } else {
          setProfil(data)
        }
      })
      .catch((err) => {
        if (!aktif) return
        setProfil(null)
        setGalat(pesanGagalProfil(err))
      })
      .finally(() => {
        if (aktif) setMemuatProfil(false)
      })
    return () => {
      aktif = false
    }
  }, [userId])

  /** Login dengan kode ruangan + password. Melempar error yang jelas. */
  const masuk = useCallback(async (ruanganKode, password) => {
    setGalat(null)
    const email = `${ruanganKode}@rsud-ami.local`
    try {
      const session = await masukAuth(email, password)
      setSesi(session)
      const data = await ambilProfil()
      if (!data) {
        await keluarAuth().catch(() => {})
        setSesi(null)
        throw new Error('Akun ini belum terhubung ke ruangan aktif. Hubungi Admin IT.')
      }
      setProfil(data)
      setGalat(null)
      return data
    } catch (err) {
      setProfil(null)
      throw err
    }
  }, [])

  /** Coba muat ulang profil tanpa memaksa login ulang. */
  const muatProfil = useCallback(async () => {
    if (!userId) return null
    setMemuatProfil(true)
    setGalat(null)
    try {
      const data = await ambilProfil()
      if (!data) {
        setProfil(null)
        setGalat('Akun ini belum terhubung ke ruangan aktif. Hubungi Admin IT.')
        return null
      }
      setProfil(data)
      return data
    } catch (err) {
      setProfil(null)
      setGalat(pesanGagalProfil(err))
      return null
    } finally {
      setMemuatProfil(false)
    }
  }, [userId])

  const keluar = useCallback(async () => {
    try {
      await keluarAuth()
    } catch {
      /* tetap bersihkan state lokal */
    } finally {
      setSesi(null)
      setProfil(null)
      setGalat(null)
    }
  }, [])

  const memuat = memuatSesi || (memuatProfil && !profil && !galat)

  const nilai = useMemo(
    () => ({
      sesi,
      profil,
      memuat,
      galat,
      masuk,
      muatProfil,
      keluar,
      apakahAdmin: profil?.role === 'admin',
      apakahCssd: profil?.role === 'cssd',
      apakahStafCssd: profil?.role === 'cssd' || profil?.role === 'admin',
      apakahUnit: profil?.role === 'unit',
    }),
    [sesi, profil, memuat, galat, masuk, muatProfil, keluar],
  )

  return <AuthContext.Provider value={nilai}>{children}</AuthContext.Provider>
}

/** Hook akses konteks autentikasi. */
export function useAuth() {
  const konteks = useContext(AuthContext)
  if (!konteks) throw new Error('useAuth harus dipakai di dalam <AuthProvider>')
  return konteks
}

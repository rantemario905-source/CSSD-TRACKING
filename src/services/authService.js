/**
 * ==========================================================================
 * Service: Autentikasi & Profil Akun
 * ==========================================================================
 */
import { supabase } from '../utils/supabaseClient.js'

function pastikanKlien() {
  if (!supabase) throw new Error('Konfigurasi Supabase belum lengkap. Hubungi Admin IT.')
}

/** Login email & password. @returns {Promise<import('@supabase/supabase-js').Session>} */
export async function masuk(email, password) {
  pastikanKlien()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.session
}

/** Keluar dari sesi. Tetap membersihkan sesi lokal bila jaringan bermasalah. */
export async function keluar() {
  pastikanKlien()
  const { error } = await supabase.auth.signOut()
  if (error) {
    try {
      await supabase.auth.signOut({ scope: 'local' })
    } catch {
      /* sesi lokal akan dibersihkan oleh pemanggil */
    }
  }
}

/** Profil akun aktif dari RPC profil_saya(). @returns {Promise<object|null>} */
export async function ambilProfil() {
  pastikanKlien()
  const { data, error } = await supabase.rpc('profil_saya')
  if (error) throw error
  return data || null
}

/** Ambil sesi yang tersimpan di perangkat. */
export async function ambilSesi() {
  pastikanKlien()
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session ?? null
}

/** Dengarkan perubahan sesi login (login/logout/refresh token). */
export function dengarkanSesi(callback) {
  pastikanKlien()
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session)
  })
  return data.subscription
}

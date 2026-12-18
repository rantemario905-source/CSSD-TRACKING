/** Ubah error Supabase / jaringan menjadi pesan Bahasa Indonesia yang jelas. */
export function pesanGalat(error) {
  if (!error) return ''
  if (typeof error === 'string') return error
  const pesan = error.message || String(error)

  if (/invalid login credentials/i.test(pesan)) return 'Password atau akun ruangan salah.'
  if (/email not confirmed/i.test(pesan)) return 'Akun belum dikonfirmasi. Hubungi Admin IT.'
  if (/user already registered/i.test(pesan)) return 'Email sudah terdaftar.'
  if (/rate limit|too many requests/i.test(pesan)) return 'Terlalu banyak percobaan. Coba lagi beberapa saat.'
  if (/failed to fetch|networkerror|fetch failed|load failed/i.test(pesan)) {
    return 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.'
  }
  if (/permission denied/i.test(pesan)) return 'Anda tidak memiliki akses untuk tindakan ini.'
  if (/row-level security/i.test(pesan)) return 'Anda tidak memiliki akses ke data ini.'
  if (/JWT expired|invalid jwt/i.test(pesan)) return 'Sesi berakhir. Silakan login kembali.'
  if (/supabase|VITE_SUPABASE/i.test(pesan)) return pesan
  return pesan
}

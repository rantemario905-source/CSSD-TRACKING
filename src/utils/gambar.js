/**
 * Kompres foto dari kamera HP sebelum diunggah ke Supabase Storage.
 * Tujuan: foto ±3 MB menjadi ±200 KB (sisi terpanjang maks 1280 px, JPEG 0.75).
 */
export async function kompresGambar(file, { sisiMaks = 1280, kualitas = 0.75 } = {}) {
  if (!file) throw new Error('File foto tidak ditemukan.')
  if (!file.type || !file.type.startsWith('image/')) throw new Error('File harus berupa gambar.')

  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const gambar = new Image()
      gambar.onload = () => resolve(gambar)
      gambar.onerror = () => reject(new Error('Foto tidak dapat dibaca. Coba pilih foto lain.'))
      gambar.src = url
    })

    const skala = Math.min(1, sisiMaks / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
    const lebar = Math.max(1, Math.round((img.naturalWidth || 1) * skala))
    const tinggi = Math.max(1, Math.round((img.naturalHeight || 1) * skala))

    const kanvas = document.createElement('canvas')
    kanvas.width = lebar
    kanvas.height = tinggi
    const ctx = kanvas.getContext('2d')
    if (!ctx) throw new Error('Browser tidak mendukung pengolahan gambar.')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, lebar, tinggi)
    ctx.drawImage(img, 0, 0, lebar, tinggi)

    const blob = await new Promise((resolve) => kanvas.toBlob(resolve, 'image/jpeg', kualitas))
    if (!blob) throw new Error('Gagal mengompres foto. Coba lagi.')
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}

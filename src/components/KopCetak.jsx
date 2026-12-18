/**
 * Kop surat resmi untuk lembar cetak (label, lembar putaran, laporan).
 * Teks mengikuti kop resmi RSUD Aji Muhammad Idris.
 */
export default function KopCetak() {
  return (
    <header className="kop-cetak">
      <p className="unit">PEMERINTAH KUTAI KARTANEGARA &middot; DINAS KESEHATAN</p>
      <p className="instansi">RUMAH SAKIT UMUM DAERAH AJI MUHAMMAD IDRIS</p>
      <p className="alamat">
        Jalan Poros Muara Badak-Marangkayu, RT02 Sumber Jembatan, Desa Tanjung Limau, Kecamatan
        Muara Badak, Kode Pos 75382
      </p>
      <p className="alamat">Pos-el: rsudajimuhammadidris1@gmail.com</p>
    </header>
  )
}

/** Isi landing publik eRapor. Tidak memuat nama, nilai, peringkat, atau data pribadi siswa. */
export function IsiLanding({ hrefMasuk = "/api/auth/login" }: { hrefMasuk?: string }) {
  return (
    <>
      <section className="er-bagian" id="alur" aria-labelledby="judul-alur">
        <div className="er-wadah">
          <p className="er-label">Alur rapor</p>
          <h2 className="er-judul" id="judul-alur">Empat langkah sampai rapor diterima siswa.</h2>
          <p className="er-teks">Setiap langkah tercatat beserta nama petugasnya. Setelah rapor diajukan, nilai dikunci sehingga rapor yang ditinjau Kepala Sekolah sama dengan yang diterima siswa.</p>
          <ol className="er-alur">
            <li><h3>Guru mapel</h3><p>Mengisi nilai akhir, menyimpan draf, lalu menetapkan final.</p></li>
            <li><h3>Wali kelas</h3><p>Memeriksa kelengkapan nilai kelas dan mengajukan rapor.</p></li>
            <li><h3>Kepala Sekolah</h3><p>Meninjau, memberi catatan revisi, atau menyetujui.</p></li>
            <li><h3>Siswa</h3><p>Melihat rapor miliknya setelah wali kelas menerbitkan.</p></li>
          </ol>
        </div>
      </section>

      <section className="er-bagian" id="fitur" aria-labelledby="judul-fitur">
        <div className="er-wadah">
          <p className="er-label">Fitur</p>
          <h2 className="er-judul" id="judul-fitur">Nilai, ketuntasan, dan tindak lanjut siswa.</h2>
          <div className="er-bento">
            <article className="er-kartu lebar gelap"><h3>Ketuntasan per mata pelajaran</h3><p>Ambang KKM atau KKTP ditetapkan per mapel dan semester sesuai aturan sekolah, lengkap dengan dasar penetapannya. Tidak ada satu angka untuk semua mapel.</p></article>
            <article className="er-kartu sedang"><h3>Klasemen yang transparan</h3><p>Rumus, cakupan, dan kelengkapan data ditampilkan. Diperbarui otomatis saat nilai final berubah.</p></article>
            <article className="er-kartu sedang"><h3>Catatan ujian</h3><p>Ketidakhadiran ujian dicatat guru. Nilai kosong tidak pernah dianggap tidak ikut ujian.</p></article>
            <article className="er-kartu sedang"><h3>Tindak lanjut</h3><p>Remedial, ujian susulan, dan klarifikasi nilai dengan penanggung jawab dan riwayat.</p></article>
            <article className="er-kartu sedang"><h3>Kalender akademik</h3><p>Ujian, tenggat nilai, review dan pembagian rapor dari kalender resmi sekolah.</p></article>
          </div>
        </div>
      </section>

      <section className="er-bagian" id="faq" aria-labelledby="judul-faq">
        <div className="er-wadah">
          <p className="er-label">Tanya jawab</p>
          <h2 className="er-judul" id="judul-faq">Pertanyaan umum</h2>
          <div className="er-faq">
            <details><summary>Bagaimana cara masuk?</summary><p>Melalui akun Humanis Insight yang sama dengan aplikasi sekolah lainnya. eRapor tidak punya formulir kata sandi sendiri.</p></details>
            <details><summary>Siapa yang bisa melihat nilai saya?</summary><p>Guru pengampu, wali kelas, dan pimpinan sesuai kewenangannya. Siswa hanya melihat nilai miliknya sendiri setelah rapor terbit.</p></details>
            <details><summary>Bagaimana klasemen akademik dihitung?</summary><p>Klasemen resmi dihitung per jurusan dan periode aktif dari nilai akhir final mata pelajaran wajib, serta hanya dapat diakses pengguna berwenang melalui SSO.</p></details>
            <details><summary>Nilai saya kosong, apakah dianggap tidak ikut ujian?</summary><p>Tidak. Status tidak ikut ujian hanya muncul bila guru pengampu mencatatnya. Nilai kosong berarti nilai belum masuk.</p></details>
          </div>
        </div>
      </section>

      <section className="er-bagian" aria-label="Masuk">
        <div className="er-wadah er-cta">
          <h2>Masuk dengan akun Humanis Insight untuk mengisi nilai atau melihat rapor.</h2>
          <a href={hrefMasuk}>Masuk melalui Humanis Insight</a>
        </div>
      </section>

      <footer className="er-kaki">
        <div className="er-wadah">
          <div>
            <h2>SMK Tiara Nusa One</h2>
            <p>Jl. Situ Jatijajar No. 04, Tapos, Depok 16451</p>
            <p className="mt-3">eRapor · bagian dari ekosistem Humanis Insight</p>
          </div>
          <div>
            <h3>Kontak</h3>
            <ul>
              <li><a href="tel:+622187916919">(021) 87916919</a></li>
              <li><a href="mailto:info@smktiaranusa.sch.id">info@smktiaranusa.sch.id</a></li>
              <li><a href="https://www.smktiaranusa.sch.id/" rel="noopener">www.smktiaranusa.sch.id</a></li>
            </ul>
          </div>
          <div>
            <h3>Aplikasi</h3>
            <ul>
              <li><a href={hrefMasuk}>Masuk eRapor</a></li>
              <li><a href="#alur">Alur rapor</a></li>
              <li><a href="#faq">Tanya jawab</a></li>
            </ul>
          </div>
        </div>
      </footer>
    </>
  );
}

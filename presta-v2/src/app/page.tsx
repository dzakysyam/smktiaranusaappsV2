import { BerandaReveal } from "@/components/beranda-reveal";
import { ScrollVelocity } from "@/components/bits/scroll-velocity";
import { SplitText } from "@/components/bits/split-text";
import { EkosistemMarquee } from "@/components/ekosistem-marquee";
import { IkonAnalitik, IkonCentang, IkonGuru, IkonJam, IkonKelas, IkonKunci, IkonLaporan, IkonPanah, IkonPengajuan, IkonPengaturan, IkonPindai, IkonQr, IkonSiswa } from "@/components/ikon";
import { getSession } from "@/lib/session";
import "./beranda.css";

const ALUR = [
  { no: "01", judul: "Tunjukkan QR", isi: "Kartu cetak atau QR di ponsel, tanpa login siswa." },
  { no: "02", judul: "Piket memindai", isi: "Hadir dan terlambat tercatat langsung sesuai jam WIB." },
  { no: "03", judul: "Wali verifikasi izin", isi: "Izin atau sakit dari sekretaris disetujui wali kelas." },
  { no: "04", judul: "Finalisasi & rekap", isi: "Belum hadir jadi TK; ringkasan bulanan ke Humanis." },
];

const MODUL = [
  {
    judul: "Presensi QR",
    isi: "Pindai kamera ponsel atau USB dengan jam server WIB.",
    poin: ["Satu catatan per siswa per hari", "Terlambat ditandai otomatis", "Izin dan sakit diverifikasi wali"],
    Ikon: IkonPindai,
    kelas: "is-utama",
  },
  { judul: "Data siswa & kartu QR", isi: "Kelola NIS, kelas, cetak ulang, atau nonaktifkan kartu hilang.", Ikon: IkonSiswa, kelas: "", poin: null },
  { judul: "Guru & petugas", isi: "Akun dari Humanis; admin atur piket, wali, dan sekretaris.", Ikon: IkonGuru, kelas: "", poin: null },
  { judul: "Kelas & wali kelas", isi: "Pantau kelas per tingkat sesuai binaan wali kelas.", Ikon: IkonKelas, kelas: "", poin: null },
  { judul: "Jadwal & hari libur", isi: "Atur jam masuk, batas terlambat, pulang, dan hari libur.", Ikon: IkonJam, kelas: "", poin: null },
  {
    judul: "Laporan, analitik & kabar orang tua",
    isi: "Rekap harian hingga bulanan, tren telat, dan notifikasi WA/email.",
    poin: null,
    Ikon: IkonAnalitik,
    kelas: "is-lebar",
  },
  { judul: "Integrasi ekosistem", isi: "SSO Humanis, ringkasan bulanan otomatis, dan API rekap eRapor.", Ikon: IkonPengaturan, kelas: "", poin: null },
];

const PERAN = [
  { judul: "Guru Piket", isi: "Pindai QR di gerbang, catat manual, dan finalisasi kelas." },
  { judul: "Wali Kelas", isi: "Pantau kelas binaan, verifikasi izin/sakit, cetak kartu QR." },
  { judul: "Sekretaris Kelas", isi: "Ajukan izin dan sakit siswa di kelasnya." },
  { judul: "Admin & Kesiswaan", isi: "Kelola siswa, kelas, jadwal, libur, petugas, dan kartu." },
  { judul: "Kepala Sekolah", isi: "Pantau kehadiran seluruh kelas dan rekap bulanan." },
];

export default async function Beranda() {
  const sesi = await getSession();
  const cta = sesi ? { href: "/dasbor", label: "Buka Dasbor" } : { href: "/masuk", label: "Masuk Sistem" };
  return (
    <div className="beranda">
      <BerandaReveal />
      <header className="b-nav">
        <a className="brand" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-tiara-nusa.jpg" alt="" width={40} height={40} />
          <span>
            <span className="brand-title">PRESTA<b>.</b></span>
            <span className="brand-sub">SMK Tiara Nusa One</span>
          </span>
        </a>
        <nav className="b-links" aria-label="Bagian halaman">
          <a href="#modul">Modul</a>
          <a href="#alur">Alur</a>
          <a href="#pengguna">Pengguna</a>
        </nav>
        <a className="btn btn-primary" href={cta.href}>
          {cta.label}
        </a>
      </header>

      <section className="b-hero">
        <div className="b-hero-teks">
          <p className="b-eyebrow">Presensi QR Sekolah</p>
          <SplitText tag="h1" text="Hadir cukup satu pindai" sorot={["satu", "pindai"]} delay={60} />
          <p className="b-lead">
            Pindai kartu QR di gerbang, kehadiran langsung masuk ke dasbor piket, wali kelas, dan kepala sekolah.
          </p>
          <div className="b-cta">
            <a className="btn btn-primary" href={cta.href}>
              {cta.label} <IkonPanah size={18} />
            </a>
            <a className="btn btn-secondary" href="#alur">
              Lihat alurnya
            </a>
          </div>
          <ul className="b-janji">
            <li><IkonCentang size={16} /> 1 catatan per hari</li>
            <li><IkonCentang size={16} /> Terlambat otomatis</li>
            <li><IkonCentang size={16} /> SSO Humanis</li>
          </ul>
        </div>

        <div className="b-hero-visual" aria-hidden="true">
          <div className="b-phone">
            <div className="b-phone-notch" />
            <div className="b-phone-screen">
              <div className="b-scan-top">
                <span className="b-seg"><i />Masuk</span>
                <span className="b-seg-off">Pulang</span>
              </div>
              <div className="b-finder">
                <span className="c tl" /><span className="c tr" /><span className="c bl" /><span className="c br" />
                <span className="b-laser" />
                <IkonQr size={88} className="b-qr" />
              </div>
              <div className="b-result">
                <span className="b-result-ic"><IkonCentang size={18} /></span>
                <span>
                  <b>Tercatat hadir</b>
                  <small>Jam server WIB · tepat waktu</small>
                </span>
              </div>
            </div>
          </div>
          <div className="b-float f1"><IkonJam size={16} /> Terlambat ditandai</div>
          <div className="b-float f2"><IkonPengajuan size={16} /> Izin diverifikasi wali</div>
          <div className="b-float f3"><IkonLaporan size={16} /> Ringkasan ke Humanis</div>
        </div>
      </section>

      <section id="modul" className="b-section b-modul-wrap">
        <div className="b-head reveal">
          <p className="b-eyebrow">Modul</p>
          <h2>Semua kebutuhan presensi dalam satu tempat</h2>
        </div>
        <div className="b-modul">
          {MODUL.map((m, i) => (
            <article key={m.judul} className={`b-modul-card ${m.kelas} reveal`} style={{ ["--rd" as string]: `${i * 60}ms` }}>
              <span className="b-modul-ikon" aria-hidden="true"><m.Ikon size={22} /></span>
              <h3>{m.judul}</h3>
              <p>{m.isi}</p>
              {m.poin ? (
                <ul>
                  {m.poin.map((x) => <li key={x}>{x}</li>)}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section id="alur" className="b-section">
        <div className="b-head reveal">
          <p className="b-eyebrow">Alur sistem</p>
          <h2>Empat langkah dari gerbang ke laporan</h2>
        </div>
        <ol className="b-alur">
          {ALUR.map((a, i) => (
            <li key={a.no} className="reveal" style={{ ["--rd" as string]: `${i * 90}ms` }}>
              <span className="b-alur-no">{a.no}</span>
              <h3>{a.judul}</h3>
              <p>{a.isi}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="pengguna" className="b-section">
        <div className="b-head reveal">
          <p className="b-eyebrow">Pengguna</p>
          <h2>Akses sesuai peran</h2>
        </div>
        <div className="b-peran">
          {PERAN.map((p, i) => (
            <article key={p.judul} className="b-card reveal" style={{ ["--rd" as string]: `${i * 70}ms` }}>
              <h3>{p.judul}</h3>
              <p>{p.isi}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="b-section">
        <div className="b-privasi reveal">
          <IkonKunci size={30} />
          <div>
            <h2>Kamera hanya membaca QR</h2>
            <p>
              Tanpa foto wajah atau biometrik. QR hanya berisi kode acak dan bisa dinonaktifkan kapan saja.
            </p>
          </div>
        </div>
      </section>

      <EkosistemMarquee aktif="presta" />
      <ScrollVelocity texts={["SMK Tiara Nusa"]} velocity={100} fontWeight={700} numCopies={6} damping={50} stiffness={400} skewWithVelocity={0} scaleWithVelocity={0} fontSize={80} />

      <footer className="b-foot">
        <span>PRESTA · SMK Tiara Nusa One</span>
        <span>
          <a href="/masuk">Masuk</a> · <a href={process.env.NEXT_PUBLIC_HUMANIS_URL || "http://localhost:3000/modul"}>Portal Humanis Insight</a>
        </span>
      </footer>
    </div>
  );
}

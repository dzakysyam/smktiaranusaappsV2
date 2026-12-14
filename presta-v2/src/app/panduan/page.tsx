import type { Metadata } from "next";
import Link from "next/link";
import { PrestaShell } from "@/components/presta-shell";
import { siapkanHalaman } from "@/lib/halaman";

export const metadata: Metadata = { title: "Panduan Penggunaan" };
export const dynamic = "force-dynamic";

const ALUR_PINDAI = [
  {
    judul: "1. Pilih sesi Masuk atau Pulang",
    isi: "Gunakan pengatur mode di kanan atas kartu pemindai. Sesi otomatis menyesuaikan jadwal pulang, namun dapat diubah manual kapan saja oleh petugas.",
  },
  {
    judul: "2. Pindai kartu QR siswa secara berurutan",
    isi: "Kartu yang sama ditahan selama 3,5 detik agar tidak mengirim pindai ganda. Begitu kartu siswa berikutnya masuk ke bingkai kamera, pemindai langsung memproses tanpa jeda tambahan.",
  },
  {
    judul: "3. Gunakan NIS bila kartu tertinggal atau rusak",
    isi: "Masukkan NIS pada kolom cadangan di bawah kamera lalu tekan Catat Presensi. Catatan tetap tercatat lengkap pada log dan riwayat kelas.",
  },
  {
    judul: "4. Aturan sesi Pulang",
    isi: "Siswa yang belum tercatat masuk tidak bisa memindai pulang via QR secara langsung. Gunakan menu pencatatan manual atau koreksi petugas bila siswa masuk tanpa memindai.",
  },
];

const PERAN = [
  {
    peran: "Guru Piket",
    tugas: "Memindai QR siswa masuk/pulang, mencatat presensi cadangan via NIS, mengoreksi status harian, dan melakukan finalisasi kelas.",
  },
  {
    peran: "Wali Kelas",
    tugas: "Memantau kehadiran kelas binaan, menyetujui atau menolak pengajuan izin/sakit dari sekretaris kelas, serta mengelola kontak orang tua.",
  },
  {
    peran: "Sekretaris Kelas",
    tugas: "Mengajukan izin atau sakit untuk teman sekelas disertai alasan yang jelas sebelum kelas difinalisasi.",
  },
  {
    peran: "Kepala Sekolah & Guru",
    tugas: "Melihat ringkasan tingkat kehadiran sekolah, tren harian, analitik siswa berisiko, dan mengunduh atau mencetak laporan.",
  },
  {
    peran: "Admin PRESTA",
    tugas: "Mengatur jadwal jam masuk dan pulang, hari libur sekolah, data siswa/kelas, penerbitan kartu QR, dan integrasi notifikasi.",
  },
];

export default async function HalamanPanduan() {
  const { aktor, nav, peran, jamServer } = await siapkanHalaman("/panduan");
  return (
    <PrestaShell
      nama={aktor.nama}
      peran={peran}
      nav={nav}
      judul="Panduan Penggunaan"
      sub="Alur kerja pemindaian QR, aturan presensi, dan pembagian tugas di PRESTA"
      jamServer={jamServer}
    >
      <div className="bento">
        <section className="card span-7" aria-labelledby="panduan-pindai">
          <div className="card-head">
            <div>
              <h2 id="panduan-pindai" className="card-title">Alur Pemindaian Presensi</h2>
              <p className="card-sub">Dirancang untuk antrean banyak siswa tanpa pencatatan ganda atau tertukar</p>
            </div>
            <Link className="btn btn-secondary btn-sm" href="/pindai">
              Buka Pemindai
            </Link>
          </div>
          <div style={{ display: "grid", gap: 12 }}>
            {ALUR_PINDAI.map((item) => (
              <div
                key={item.judul}
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--bg-subtle)",
                }}
              >
                <strong style={{ display: "block", fontSize: 14, color: "var(--ink)" }}>{item.judul}</strong>
                <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "var(--ink-soft)" }}>{item.isi}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="card span-5" aria-labelledby="panduan-peran">
          <div className="card-head">
            <div>
              <h2 id="panduan-peran" className="card-title">Pembagian Peran</h2>
              <p className="card-sub">Hak akses otomatis mengikuti peran di Humanis Insight</p>
            </div>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            {PERAN.map((p) => (
              <div
                key={p.peran}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                }}
              >
                <strong style={{ display: "block", fontSize: 13.5, color: "var(--ink)" }}>{p.peran}</strong>
                <p style={{ margin: "3px 0 0", fontSize: 13, color: "var(--muted)" }}>{p.tugas}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PrestaShell>
  );
}

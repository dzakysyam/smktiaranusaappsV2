"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { riwayatSiswa } from "@/lib/layanan";
import { LABEL_STATUS, type StatusTampil } from "@/domain/presensi";
import { KoreksiDialog } from "./detail-kelas";
import { IkonUnduh } from "./ikon";
import { formatPersen, StatusPill } from "./ui";

type Data = Awaited<ReturnType<typeof riwayatSiswa>>;

const AKSI: Record<string, string> = {
  PINDAI_MENGGANTI_STATUS: "Dipindai, status diganti",
  CATAT_MANUAL_MASUK: "Catat manual masuk",
  CATAT_MANUAL_PULANG: "Catat manual pulang",
  KOREKSI_STATUS: "Koreksi status",
  AJUKAN_IZIN: "Mengajukan izin",
  AJUKAN_SAKIT: "Mengajukan sakit",
  VERIFIKASI_PENGAJUAN: "Pengajuan diverifikasi",
  TOLAK_PENGAJUAN: "Pengajuan ditolak",
  FINALISASI: "Finalisasi guru piket",
  KARTU_DITERBITKAN: "Kartu QR diterbitkan",
  KARTU_DIGANTI: "Kartu QR diganti",
  KARTU_DICABUT: "Kartu QR dinonaktifkan",
};

function label(s: string | null) {
  if (!s) return "";
  return LABEL_STATUS[s as StatusTampil] ?? s;
}

export function RiwayatSiswa({ data }: { data: Data }) {
  const router = useRouter();
  const [koreksi, setKoreksi] = useState<{ id: string; nama: string; status: StatusTampil; tanggal: string } | null>(null);
  const h = data.hitungan;
  return (
    <>
      <section className="hero-band reveal">
        <div className="kelas-hero">
          <div>
            <p className="dash-hello">Riwayat presensi</p>
            <h2 className="dash-date">{data.siswa.nama}</h2>
            <div className="hero-meta">
              <span className="hero-pill">NIS {data.siswa.nis}</span>
              <span className="hero-pill">{data.kelas?.nama ?? "Tanpa kelas"}</span>
              <span className="hero-pill">{data.kartu ? "Kartu QR aktif" : "Belum punya kartu QR"}</span>
            </div>
            <div className="dash-actions" style={{ marginTop: 14 }}>
              <a
                className="btn btn-secondary"
                href={`/api/v1/dasbor/export-pptx?siswaId=${encodeURIComponent(data.siswa.id)}&dari=${encodeURIComponent(data.dari)}&sampai=${encodeURIComponent(data.sampai)}`}
              >
                <IkonUnduh size={18} /> Unduh PowerPoint (.pptx)
              </a>
            </div>
          </div>
          <div className="ring" style={{ ["--p" as string]: data.tingkat ?? 0 }} role="img" aria-label={`Tingkat kehadiran ${formatPersen(data.tingkat)}`}>
            <div>
              <b>{data.tingkat === null ? "–" : `${Math.round(data.tingkat)}%`}</b>
              <small>30 hari</small>
            </div>
          </div>
        </div>
      </section>
      <section className="bento reveal">
        {[
          { l: "Hadir", n: h.hadir, w: "var(--hadir)" },
          { l: "Terlambat", n: h.terlambat, w: "#ea580c" },
          { l: "Izin", n: h.izin, w: "var(--izin)" },
          { l: "Sakit", n: h.sakit, w: "var(--sakit)" },
          { l: "Tanpa Ket.", n: h.tanpaKeterangan, w: "var(--tk)" },
          { l: "Belum", n: h.belum, w: "var(--belum)" },
        ].map((k) => (
          <div key={k.l} className="kpi span-2" style={{ ["--kpi" as string]: k.w, ["--kpi-fill" as string]: h.total ? k.n / h.total : 0 }}>
            <span className="kpi-label">{k.l}</span>
            <span className="kpi-value">{k.n}</span>
          </div>
        ))}
      </section>
      <div className="bento">
        <section className="card span-8 reveal" aria-labelledby="judul-harian">
          <div className="card-head">
            <div>
              <h2 id="judul-harian" className="card-title">Per hari sekolah</h2>
              <p className="card-sub">{data.dari} s.d. {data.sampai} · hari libur tidak ditampilkan</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Tanggal</th><th>Status</th><th>Masuk</th><th>Pulang</th><th>Keterangan</th>{data.izin.koreksi ? <th aria-label="Aksi" /> : null}</tr>
              </thead>
              <tbody>
                {data.harian.map((r) => (
                  <tr key={r.tanggal}>
                    <td>{r.label}</td>
                    <td><StatusPill status={r.status} terlambat={r.terlambat} menit={r.menitTerlambat} /></td>
                    <td className="tabular">{r.jamMasuk ?? "–"}</td>
                    <td className="tabular">{r.jamPulang ?? "–"}</td>
                    <td className="ket"><span className="ket-teks" title={r.catatan ?? ""}>{r.catatan ?? ""}</span></td>
                    {data.izin.koreksi ? (
                      <td className="aksi"><button type="button" className="btn btn-ghost btn-sm" onClick={() => setKoreksi({ id: data.siswa.id, nama: data.siswa.nama, status: r.status, tanggal: r.tanggal })}>Koreksi</button></td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.harian.length ? <p className="empty"><b>Belum ada hari sekolah</b>Riwayat muncul setelah ada hari efektif.</p> : null}
          </div>
        </section>
        <section className="card span-4 reveal" aria-labelledby="judul-jejak">
          <div className="card-head">
            <div>
              <h2 id="judul-jejak" className="card-title">Jejak perubahan</h2>
              <p className="card-sub">Siapa mengubah apa, kapan, dan alasannya</p>
            </div>
          </div>
          <ol className="jejak">
            {data.jejak.map((j) => (
              <li key={j.id}>
                <b>{AKSI[j.aksi] ?? j.aksi}</b>
                <span>
                  {j.tanggal}
                  {j.statusSebelum || j.statusSesudah ? ` · ${label(j.statusSebelum)} → ${label(j.statusSesudah)}` : ""}
                </span>
                {j.alasan ? <span className="jejak-alasan">“{j.alasan}”</span> : null}
                <span className="jejak-oleh">{j.olehNama} · {new Date(j.pada).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}</span>
              </li>
            ))}
          </ol>
          {!data.jejak.length ? <p className="empty"><b>Belum ada perubahan</b>Pindai QR biasa tidak membuat jejak; koreksi dan pengajuan tercatat di sini.</p> : null}
        </section>
      </div>
      <KoreksiDialog
        baris={koreksi}
        tanggal={koreksi?.tanggal ?? ""}
        onTutup={() => setKoreksi(null)}
        onSelesai={() => router.refresh()}
      />
    </>
  );
}

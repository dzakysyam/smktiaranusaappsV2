"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Ringkasan, BarisKelas } from "@/lib/layanan";
import type { TitikTren } from "@/domain/rekap";
import { IkonPindai, IkonUnduh } from "./ikon";
import { Angka, api, formatPersen } from "./ui";
import ActivityRibbon from "./bits/activity-ribbon";

const KPI: { kunci: "hadir" | "terlambat" | "izin" | "sakit" | "tanpaKeterangan" | "belum"; label: string; warna: string }[] = [
  { kunci: "hadir", label: "Hadir", warna: "var(--hadir)" },
  { kunci: "terlambat", label: "Terlambat", warna: "#ea580c" },
  { kunci: "izin", label: "Izin", warna: "var(--izin)" },
  { kunci: "sakit", label: "Sakit", warna: "var(--sakit)" },
  { kunci: "tanpaKeterangan", label: "Tanpa Ket.", warna: "var(--tk)" },
  { kunci: "belum", label: "Belum Presensi", warna: "var(--belum)" },
];

/** Polling ringkasan: 15 detik saat tab terlihat, berhenti saat tersembunyi. */
export function useRingkasan(awal: Ringkasan, tanggal: string) {
  const [data, setData] = useState(awal);
  const [tersambung, setTersambung] = useState(true);
  const [memuat, setMemuat] = useState(false);
  const pertama = useRef(true);
  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      setData(await api<Ringkasan>(`/api/v1/ringkasan?tanggal=${tanggal}`));
      setTersambung(true);
    } catch {
      setTersambung(false);
    } finally {
      setMemuat(false);
    }
  }, [tanggal]);
  useEffect(() => {
    if (pertama.current && tanggal === awal.tanggal) {
      pertama.current = false;
    } else {
      void muat();
    }
    let id = 0;
    const jadwal = () => {
      window.clearInterval(id);
      if (document.visibilityState === "visible") id = window.setInterval(() => void muat(), 15_000);
    };
    const saatTerlihat = () => {
      if (document.visibilityState === "visible") void muat();
      jadwal();
    };
    jadwal();
    document.addEventListener("visibilitychange", saatTerlihat);
    window.addEventListener("online", saatTerlihat);
    const putus = () => setTersambung(false);
    window.addEventListener("offline", putus);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", saatTerlihat);
      window.removeEventListener("online", saatTerlihat);
      window.removeEventListener("offline", putus);
    };
  }, [muat, tanggal, awal.tanggal]);
  return { data, tersambung, memuat, muat };
}

function salam(jam: string) {
  const h = Number(jam.slice(0, 2));
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

export function Dasbor({ awal, nama, bisaPindai }: { awal: Ringkasan; nama: string; bisaPindai: boolean }) {
  const [tanggal, setTanggal] = useState(awal.tanggal);
  const { data, tersambung, memuat } = useRingkasan(awal, tanggal);
  const t = data.total;
  const tercatat = t.total - t.belum;
  const diperbarui = new Date(data.diperbaruiPada).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const pctTercatat = t.total ? Math.round((tercatat / t.total) * 100) : 0;

  return (
    <div className="bento">
      <section className="hero-band span-8 reveal" aria-labelledby="judul-hero">
        <div className="dash-hero">
          <div style={{ minWidth: 0 }}>
            <p className="dash-hello">{salam(data.jamServer)}, {nama.split(" ")[0]}</p>
            <h2 id="judul-hero" className="dash-date">{data.labelTanggal}</h2>
            <div className="hero-meta">
              <span className="hero-pill">
                <span className={`live-dot${tersambung ? "" : " is-off"}`} aria-hidden="true" />
                {tersambung ? "Terhubung" : "Koneksi terputus, mencoba lagi"}
              </span>
              <span className="hero-pill">Diperbarui {diperbarui}{memuat ? " ·" : ""}</span>
              <span className="hero-pill">Total {t.total.toLocaleString("id-ID")} siswa · {data.perKelas.length} kelas</span>
              <span className="hero-pill">Petugas aktif: {data.jumlahPetugas}</span>
              {data.tahunAktif ? <span className="hero-pill">Tahun Pelajaran {data.tahunAktif}</span> : null}
              {data.jadwal && data.hariEfektif ? (
                <span className="hero-pill">Masuk {data.jadwal.masukMulai}–{data.jadwal.batasMasuk} · Pulang {data.jadwal.pulangMulai}</span>
              ) : null}
            </div>
            {!data.hariEfektif ? (
              <p className="dash-libur">{data.libur ? `Hari libur: ${data.libur}.` : "Tidak ada jadwal presensi pada tanggal ini."}</p>
            ) : (
              <div className="dash-progress">
                <div className="dash-progress-row">
                  <span>
                    <b className="tabular"><Angka nilai={tercatat} /></b> dari <span className="tabular">{t.total.toLocaleString("id-ID")}</span> siswa tercatat ·{" "}
                    <b className="tabular">{data.kelasTerverifikasi}</b>/{data.perKelas.length} kelas selesai diverifikasi
                  </span>
                  <span className="tabular">{pctTercatat}%</span>
                </div>
                <div className="dash-bar"><span style={{ width: `${pctTercatat}%` }} /></div>
              </div>
            )}
            <div className="dash-actions">
              <label className="dash-tgl">
                <span className="sr-only">Tanggal</span>
                <input type="date" value={tanggal} max={data.hariIni} onChange={(e) => e.target.value && setTanggal(e.target.value)} />
              </label>
              {bisaPindai && tanggal === data.hariIni ? (
                <Link className="btn dash-scan" href="/pindai">
                  <IkonPindai size={18} /> Buka pemindai
                </Link>
              ) : null}
              <a className="btn btn-secondary" href={`/api/v1/dasbor/export-pptx?tanggal=${encodeURIComponent(tanggal)}`}>
                <IkonUnduh size={18} /> Unduh PowerPoint (.pptx)
              </a>
            </div>
          </div>
          <div className="ring" style={{ ["--p" as string]: data.tingkat ?? 0 }} role="img" aria-label={`Tingkat kehadiran ${formatPersen(data.tingkat)}`}>
            <div>
              <b>{data.tingkat === null ? "–" : `${Math.round(data.tingkat)}%`}</b>
              <small>tingkat hadir</small>
            </div>
          </div>
        </div>
      </section>

      <section className="span-4 kpi-grid reveal" style={{ ["--rd" as string]: "60ms" }} aria-label="Ringkasan status">
        {KPI.map((k) => {
          const n = t[k.kunci];
          return (
            <div key={k.kunci} className="kpi" style={{ ["--kpi" as string]: k.warna, ["--kpi-fill" as string]: t.total ? n / t.total : 0 }}>
              <span className="kpi-label">{k.label}</span>
              <span className="kpi-value"><Angka nilai={n} /></span>
            </div>
          );
        })}
      </section>

      <section className="card span-8 reveal" style={{ ["--rd" as string]: "80ms" }} aria-labelledby="judul-tren">
        <div className="card-head">
          <div>
            <h2 id="judul-tren" className="card-title">Tren kehadiran</h2>
            <p className="card-sub">{data.tren.length} hari sekolah terakhir · biru tepat waktu, oranye terlambat</p>
          </div>
          <span className="chip">Rata-rata {formatPersen(rataRata(data.tren))}</span>
        </div>
        <ActivityRibbon
          label="Tren kehadiran harian"
          unit="siswa hadir"
          color="#1d4ed8"
          height={140}
          strokeWidth={2.25}
          rounded
          showGrid
          showDelta
          showRange
          data={
            data.tren.length > 0
              ? data.tren.map((pt) => {
                  const [, m, d] = pt.tanggal.split("-");
                  return { label: `${Number(d)}/${Number(m)}`, value: pt.hadir };
                })
              : [
                  { label: "Sen", value: 0 },
                  { label: "Sel", value: 0 },
                  { label: "Rab", value: 0 },
                  { label: "Kam", value: 0 },
                  { label: "Jum", value: 0 },
                ]
          }
        />
      </section>

      <section className="card span-4 reveal" style={{ ["--rd" as string]: "120ms" }} aria-labelledby="judul-feed">
        <div className="card-head">
          <div>
            <h2 id="judul-feed" className="card-title">Pindai terbaru</h2>
            <p className="card-sub">Pindaian masuk dan pulang hari ini</p>
          </div>
        </div>
        {data.pindaiTerbaru.length ? (
          <ul className="feed">
            {data.pindaiTerbaru.slice(0, 8).map((l) => {
              const ok = l.hasil === "TERCATAT" || l.hasil === "SUDAH_TERCATAT";
              return (
                <li key={`${l.pada}-${l.nama}`}>
                  <span
                    className="feed-icon"
                    style={{ background: ok ? (l.terlambat ? "var(--telat-wash)" : "var(--hadir-wash)") : "var(--tk-wash)", color: ok ? (l.terlambat ? "var(--telat)" : "var(--hadir)") : "var(--tk)" }}
                  >
                    {l.sesi === "MASUK" ? "M" : "P"}
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span className="feed-name">{l.nama}</span>
                    <span className="feed-sub"> · {l.kelas ?? "-"} · {labelHasil(l.hasil, l.terlambat)}</span>
                  </span>
                  <span className="feed-time">{l.jam}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="empty"><b>Belum ada pindaian</b>Pindaian QR hari ini akan muncul di sini.</p>
        )}
      </section>

      <section className="span-12 reveal" style={{ ["--rd" as string]: "100ms" }} aria-labelledby="judul-kelas">
        <div className="card-head" style={{ marginBottom: 12 }}>
          <div>
            <h2 id="judul-kelas" className="card-title">Monitoring kelas</h2>
            <p className="card-sub">Pindai QR · verifikasi wali · finalisasi piket</p>
          </div>
          {data.pengajuanMenunggu ? <Link className="chip" href="/pengajuan">{data.pengajuanMenunggu} pengajuan menunggu</Link> : null}
        </div>
        <KelasGrid baris={data.perKelas} tanggal={data.tanggal} />
      </section>
    </div>
  );
}

function rataRata(t: TitikTren[]) {
  const ada = t.filter((x) => x.tingkat !== null);
  if (!ada.length) return null;
  return Math.round((ada.reduce((a, x) => a + (x.tingkat ?? 0), 0) / ada.length) * 10) / 10;
}

function labelHasil(h: string, terlambat: boolean) {
  if (h === "TERCATAT") return terlambat ? "terlambat" : "tercatat";
  if (h === "SUDAH_TERCATAT") return "pindai ulang";
  const peta: Record<string, string> = {
    QR_DICABUT: "kartu sudah nonaktif",
    QR_TIDAK_DIKENAL: "QR tidak dikenal",
    FORMAT_QR: "bukan QR Presta",
    SISWA_TIDAK_AKTIF: "siswa nonaktif",
    BELUM_WAKTU_MASUK: "belum jam masuk",
    BELUM_WAKTU_PULANG: "belum jam pulang",
    SESI_MASUK_DITUTUP: "sesi masuk ditutup",
    SESI_PULANG_DITUTUP: "sesi pulang ditutup",
    HARI_LIBUR: "hari libur",
    TIDAK_ADA_JADWAL: "tidak ada jadwal",
  };
  return peta[h] ?? "ditolak";
}

export function Tren({ titik }: { titik: TitikTren[] }) {
  if (!titik.length) return <p className="empty"><b>Belum ada data</b>Tren muncul setelah ada hari sekolah yang berjalan.</p>;
  const W = 640;
  const H = 200;
  const pad = 26;
  const maks = Math.max(1, ...titik.map((t) => t.hadir + t.tidakHadir + t.belum));
  const lebar = (W - pad * 2) / titik.length;
  const bw = Math.min(28, lebar * 0.62);
  return (
    <div className="trend">
      <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label="Grafik tren kehadiran harian">
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} className="grid-line" x1={pad} x2={W - pad} y1={H - (H - 20) * g} y2={H - (H - 20) * g} />
        ))}
        {titik.map((t, i) => {
          const x = pad + i * lebar + (lebar - bw) / 2;
          const tinggiHadir = ((H - 20) * t.hadir) / maks;
          const tinggiTelat = ((H - 20) * t.terlambat) / maks;
          const [, m, d] = t.tanggal.split("-");
          return (
            <g key={t.tanggal}>
              <title>{`${t.tanggal}: hadir ${t.hadir} (terlambat ${t.terlambat}), tidak hadir ${t.tidakHadir}, belum ${t.belum}`}</title>
              <rect className="bar-h" x={x} y={H - tinggiHadir} width={bw} height={Math.max(0, tinggiHadir - tinggiTelat)} rx={5} style={{ transformOrigin: `${x}px ${H}px`, animation: `bar-tumbuh .8s var(--ease-out) ${i * 30}ms both` }} />
              <rect className="bar-t" x={x} y={H - tinggiTelat} width={bw} height={tinggiTelat} rx={5} style={{ transformOrigin: `${x}px ${H}px`, animation: `bar-tumbuh .8s var(--ease-out) ${i * 30}ms both` }} />
              <text x={x + bw / 2} y={H + 16} textAnchor="middle">{`${Number(d)}/${Number(m)}`}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function KelasGrid({ baris, tanggal }: { baris: BarisKelas[]; tanggal: string }) {
  if (!baris.length) return <p className="empty card"><b>Belum ada kelas</b>Admin bisa menambahkan kelas di Pengaturan atau mengimpor data Presta lama.</p>;
  return (
    <div className="kelas-grid">
      {baris.map((k) => {
        const h = k.hitungan;
        const pct = h.total ? Math.round((k.tahap.tercatat / h.total) * 100) : 0;
        const segmen = [
          { n: h.hadir - h.terlambat, w: "var(--hadir)" },
          { n: h.terlambat, w: "#fb923c" },
          { n: h.izin, w: "var(--izin)" },
          { n: h.sakit, w: "var(--sakit)" },
          { n: h.tanpaKeterangan, w: "var(--tk)" },
        ];
        return (
          <Link key={k.kelasId} href={`/kelas/${k.kelasId}?tanggal=${tanggal}`} className="kelas-card">
            <div className="kelas-card-head">
              <span className="kelas-name">{k.nama}</span>
              <span className="kelas-pct">{formatPersen(k.tingkat)}</span>
            </div>
            <div className="stack" aria-hidden="true">
              {segmen.map((s, i) => (h.total ? <span key={i} style={{ width: `${(s.n / h.total) * 100}%`, background: s.w }} /> : null))}
            </div>
            <div className="mini-counts">
              <span>H <b>{h.hadir}</b></span>
              <span>T <b>{h.terlambat}</b></span>
              <span>I <b>{h.izin}</b></span>
              <span>S <b>{h.sakit}</b></span>
              <span>TK <b>{h.tanpaKeterangan}</b></span>
              <span>Belum <b>{h.belum}</b></span>
            </div>
            <div className="steps" aria-label="Tahap verifikasi kelas">
              <div className={`step${pct === 100 ? " is-done" : ""}`}>
                <span>Sekretaris · {pct}%</span>
                <span className="step-bar"><span style={{ width: `${pct}%` }} /></span>
              </div>
              <div className={`step${k.tahap.pengajuanMenunggu ? " is-warn" : " is-done"}`}>
                <span>{k.tahap.pengajuanMenunggu ? `${k.tahap.pengajuanMenunggu} pengajuan` : "Walas / Guru"}</span>
                <span className="step-bar"><span style={{ width: k.tahap.pengajuanMenunggu ? "45%" : "100%" }} /></span>
              </div>
              <div className={`step${k.tahap.final ? " is-done" : ""}`}>
                <span>{k.tahap.final ? "Piket Final" : "Guru Piket"}</span>
                <span className="step-bar"><span style={{ width: k.tahap.final ? "100%" : "0%" }} /></span>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "var(--muted)", borderTop: "1px dashed var(--border)", paddingTop: "8px" }}>
              <span>{h.total} siswa</span>
              <span style={{ fontWeight: 700, color: "var(--blue-500)" }}>Lihat detail →</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

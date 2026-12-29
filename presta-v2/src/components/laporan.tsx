"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { laporan as fnLaporan } from "@/lib/layanan";
import { akhirBulan, awalBulan, awalMinggu, geserTanggal } from "@/domain/waktu";
import { Tren } from "./dasbor";
import { IkonCetak, IkonUnduh } from "./ikon";
import { GlideSelect } from "./bits/glide-select";
import { api, formatPersen, StatusPill, useToast } from "./ui";

type Data = Awaited<ReturnType<typeof fnLaporan>>;
type Jenis = "harian" | "mingguan" | "bulanan" | "semester" | "rentang";
type SemesterTipe = "ganjil" | "genap";

function rentang(jenis: Jenis, acuan: string, dari: string, sampai: string, semester: SemesterTipe, tahunAjaranMulai: number) {
  if (jenis === "harian") return { dari: acuan, sampai: acuan };
  if (jenis === "mingguan") {
    const m = awalMinggu(acuan);
    return { dari: m, sampai: geserTanggal(m, 6) };
  }
  if (jenis === "bulanan") return { dari: awalBulan(acuan), sampai: akhirBulan(acuan) };
  if (jenis === "semester") {
    return semester === "ganjil"
      ? { dari: `${tahunAjaranMulai}-07-01`, sampai: `${tahunAjaranMulai}-12-31` }
      : { dari: `${tahunAjaranMulai + 1}-01-01`, sampai: `${tahunAjaranMulai + 1}-06-30` };
  }
  return { dari, sampai };
}

export function Laporan({ awal, kelas, bisaUnduh, hariIni }: { awal: Data; kelas: { id: string; nama: string }[]; bisaUnduh: boolean; hariIni: string }) {
  const toast = useToast();
  const bulanIni = Number(hariIni.slice(5, 7));
  const tahunIni = Number(hariIni.slice(0, 4));
  const [jenis, setJenis] = useState<Jenis>("bulanan");
  const [acuan, setAcuan] = useState(hariIni);
  const [semester, setSemester] = useState<SemesterTipe>(bulanIni >= 7 ? "ganjil" : "genap");
  const [tahunAjaranMulai, setTahunAjaranMulai] = useState<number>(bulanIni >= 7 ? tahunIni : tahunIni - 1);
  const [dari, setDari] = useState(awal.dari);
  const [sampai, setSampai] = useState(awal.sampai);
  const [kelasId, setKelasId] = useState("");
  const [status, setStatus] = useState("");
  const [data, setData] = useState(awal);
  const [memuat, setMemuat] = useState(false);
  const pertama = useRef(true);
  const r = useMemo(() => rentang(jenis, acuan, dari, sampai, semester, tahunAjaranMulai), [jenis, acuan, dari, sampai, semester, tahunAjaranMulai]);
  const query = useMemo(() => {
    const q = new URLSearchParams({ dari: r.dari, sampai: r.sampai });
    if (kelasId) q.set("kelasId", kelasId);
    if (status) q.set("status", status);
    return q.toString();
  }, [r, kelasId, status]);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      setData(await api<Data>(`/api/v1/laporan?${query}`));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memuat laporan.", "error");
    } finally {
      setMemuat(false);
    }
  }, [query, toast]);

  useEffect(() => {
    if (pertama.current) {
      pertama.current = false;
      if (query === `dari=${awal.dari}&sampai=${awal.sampai}`) return;
    }
    void muat();
  }, [muat, query, awal.dari, awal.sampai]);

  const t = data.total;
  const pilihanTahun = [tahunIni - 2, tahunIni - 1, tahunIni];
  return (
    <>
      <section className="card reveal" aria-label="Saringan laporan">
        <div className="toolbar">
          <div className="field field-seg">
            <span>Jenis laporan</span>
            <GlideSelect
              ariaLabel="Jenis laporan"
              value={jenis}
              onChange={setJenis}
              options={(["harian", "mingguan", "bulanan", "semester", "rentang"] as Jenis[]).map((j) => ({ value: j, label: j[0]!.toUpperCase() + j.slice(1) }))}
            />
          </div>
          {jenis === "rentang" ? (
            <>
              <label className="field"><span>Dari</span><input type="date" className="input" value={dari} max={sampai} onChange={(e) => e.target.value && setDari(e.target.value)} /></label>
              <label className="field"><span>Sampai</span><input type="date" className="input" value={sampai} min={dari} onChange={(e) => e.target.value && setSampai(e.target.value)} /></label>
            </>
          ) : jenis === "semester" ? (
            <>
              <label className="field">
                <span>Semester</span>
                <select className="select" value={semester} onChange={(e) => setSemester(e.target.value as SemesterTipe)}>
                  <option value="ganjil">Ganjil (Jul - Des)</option>
                  <option value="genap">Genap (Jan - Jun)</option>
                </select>
              </label>
              <label className="field">
                <span>Tahun ajaran</span>
                <select className="select" value={tahunAjaranMulai} onChange={(e) => setTahunAjaranMulai(Number(e.target.value))}>
                  {pilihanTahun.map((th) => (
                    <option key={th} value={th}>{th}/{th + 1}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <label className="field">
              <span>{jenis === "harian" ? "Tanggal" : jenis === "mingguan" ? "Minggu yang memuat" : "Bulan yang memuat"}</span>
              <input type="date" className="input" value={acuan} max={hariIni} onChange={(e) => e.target.value && setAcuan(e.target.value)} />
            </label>
          )}
          <label className="field">
            <span>Kelas</span>
            <select className="select" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
              <option value="">Semua kelas</option>
              {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Rincian status</span>
            <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tidak ditampilkan</option>
              <option value="TERLAMBAT">Terlambat</option>
              <option value="IZIN">Izin</option>
              <option value="SAKIT">Sakit</option>
              <option value="TANPA_KETERANGAN">Tanpa Keterangan</option>
              <option value="BELUM_PRESENSI">Belum Presensi</option>
              <option value="HADIR">Hadir</option>
            </select>
          </label>
        </div>
        <div className="toolbar" style={{ marginTop: 12 }}>
          <span className="chip">{r.dari === r.sampai ? r.dari : `${r.dari} s.d. ${r.sampai}`} · {data.hariEfektif.length} hari efektif</span>
          {memuat ? <span className="hint">Memuat...</span> : null}
          <span style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
            {bisaUnduh ? (
              <a className="btn btn-primary" href={`/api/v1/laporan?${query}&format=xlsx&jenis=rekap`}>
                <IkonUnduh size={18} /> Unduh Rekap Excel (.xlsx)
              </a>
            ) : null}
            <a className="btn btn-secondary" href={`/api/v1/dasbor/export-pptx?${query}`}>
              <IkonUnduh size={18} /> Unduh PowerPoint (.pptx)
            </a>
            {bisaUnduh ? (
              <>
                <a className="btn btn-secondary" href={`/api/v1/laporan?${query}&format=csv&jenis=rekap`}>
                  <IkonUnduh size={18} /> Unduh Rekap CSV
                </a>
                {status ? (
                  <a className="btn btn-secondary" href={`/api/v1/laporan?${query}&format=csv&jenis=rincian`}>
                    <IkonUnduh size={18} /> Unduh Rincian CSV
                  </a>
                ) : null}
              </>
            ) : null}
            <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
              <IkonCetak size={18} /> Cetak / PDF
            </button>
          </span>
        </div>
        <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
          Keterangan: Siswa dengan atribut Terlambat tetap dihitung sebagai Hadir (datang melewati batas jam masuk).
        </p>
      </section>

      <section className="bento reveal" aria-label="Ringkasan">
        <div className="kpi span-3" style={{ ["--kpi" as string]: "var(--blue-500)", ["--kpi-fill" as string]: (data.tingkat ?? 0) / 100 }}>
          <span className="kpi-label">Tingkat kehadiran</span>
          <span className="kpi-value">{formatPersen(data.tingkat)}</span>
          <span className="kpi-foot">Hadir ÷ (Hadir + Izin + Sakit + TK)</span>
        </div>
        {[
          { l: "Hadir", n: t.hadir, w: "var(--hadir)" },
          { l: "Terlambat", n: t.terlambat, w: "#ea580c" },
          { l: "Izin + Sakit", n: t.izin + t.sakit, w: "var(--izin)" },
          { l: "Tanpa Ket.", n: t.tanpaKeterangan, w: "var(--tk)" },
          { l: "Belum", n: t.belum, w: "var(--belum)" },
        ].map((k) => (
          <div key={k.l} className="kpi span-2" style={{ ["--kpi" as string]: k.w, ["--kpi-fill" as string]: t.total ? k.n / t.total : 0 }}>
            <span className="kpi-label">{k.l}</span>
            <span className="kpi-value tabular">{k.n.toLocaleString("id-ID")}</span>
          </div>
        ))}
      </section>

      {data.trend.length > 1 ? (
        <section className="card reveal" aria-label="Grafik kehadiran">
          <div className="card-head"><h2 className="card-title">Grafik kehadiran</h2></div>
          <Tren titik={data.trend} />
        </section>
      ) : null}

      <section className="card reveal" aria-labelledby="judul-perkelas">
        <div className="card-head"><h2 id="judul-perkelas" className="card-title">Rekap per kelas</h2></div>
        <div className="table-wrap">
          <table className="table table-plain">
            <thead><tr><th>Kelas</th><th className="num">H</th><th className="num">T</th><th className="num">I</th><th className="num">S</th><th className="num">TK</th><th className="num">Belum</th><th className="num">%</th></tr></thead>
            <tbody>
              {data.perKelas.map((k) => (
                <tr key={k.kelasId}>
                  <td><b>{k.nama}</b></td>
                  <td className="num">{k.hitungan.hadir}</td><td className="num">{k.hitungan.terlambat}</td><td className="num">{k.hitungan.izin}</td>
                  <td className="num">{k.hitungan.sakit}</td><td className="num">{k.hitungan.tanpaKeterangan}</td><td className="num">{k.hitungan.belum}</td>
                  <td className="num"><b>{formatPersen(k.tingkat)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {status ? (
        <section className="card reveal" aria-labelledby="judul-rincian">
          <div className="card-head"><h2 id="judul-rincian" className="card-title">Rincian ({data.rincian.length} catatan)</h2></div>
          <div className="table-wrap">
            <table className="table table-rincian">
              <thead><tr><th>No</th><th>NIS</th><th>Nama</th><th>Status</th><th>Tanggal</th><th>Masuk</th><th>Keterangan</th></tr></thead>
              <tbody>
                {data.rincian.slice(0, 500).map((x, i) => (
                  <tr key={`${x.siswaId}-${x.tanggal}`}>
                    <td className="num">{i + 1}</td><td className="tabular">{x.nis}</td><td>{x.nama} <span className="hint">· {x.kelas}</span></td>
                    <td><StatusPill status={x.status} terlambat={x.terlambat} menit={x.menitTerlambat} /></td>
                    <td className="tabular">{x.tanggal}</td><td className="tabular">{x.jamMasuk ?? "–"}</td>
                    <td className="ket"><span className="ket-teks">{x.catatan ?? ""}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.rincian.length > 500 ? <p className="hint" style={{ padding: 12 }}>Menampilkan 500 pertama. Unduh rincian untuk semua catatan.</p> : null}
            {!data.rincian.length ? <p className="empty"><b>Tidak ada catatan</b>Tidak ada siswa dengan status ini pada periode tersebut.</p> : null}
          </div>
        </section>
      ) : null}

      <section className="card reveal" aria-labelledby="judul-persiswa">
        <div className="card-head"><h2 id="judul-persiswa" className="card-title">Rekap per siswa</h2></div>
        <div className="table-wrap">
          <table className="table table-plain">
            <thead><tr><th>NIS</th><th>Nama</th><th>Kelas</th><th className="num">H</th><th className="num">T</th><th className="num">I</th><th className="num">S</th><th className="num">TK</th><th className="num">%</th></tr></thead>
            <tbody>
              {data.perSiswa.slice(0, 1000).map((s) => (
                <tr key={s.siswaId}>
                  <td className="tabular">{s.nis}</td><td>{s.nama}</td><td>{s.kelas}</td>
                  <td className="num">{s.hitungan.hadir}</td><td className="num">{s.hitungan.terlambat}</td><td className="num">{s.hitungan.izin}</td>
                  <td className="num">{s.hitungan.sakit}</td><td className="num">{s.hitungan.tanpaKeterangan}</td><td className="num">{formatPersen(s.tingkat)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.perSiswa.length ? <p className="empty"><b>Belum ada data</b>Tidak ada siswa aktif pada saringan ini.</p> : null}
        </div>
      </section>
    </>
  );
}

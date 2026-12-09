"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { HasilAnalitik } from "@/lib/layanan-analitik";
import { akhirBulan, awalBulan, formatTanggalPanjang, geserTanggal } from "@/domain/waktu";
import { GlideSelect } from "./bits/glide-select";
import { api, formatPersen, useToast } from "./ui";

type Jenis = "4minggu" | "bulan" | "bulanLalu" | "rentang";
const PILIHAN: { k: Jenis; l: string }[] = [
  { k: "4minggu", l: "4 minggu" },
  { k: "bulan", l: "Bulan ini" },
  { k: "bulanLalu", l: "Bulan lalu" },
  { k: "rentang", l: "Rentang" },
];

function rentang(jenis: Jenis, hariIni: string, dari: string, sampai: string) {
  if (jenis === "4minggu") return { dari: geserTanggal(hariIni, -27), sampai: hariIni };
  if (jenis === "bulan") return { dari: awalBulan(hariIni), sampai: akhirBulan(hariIni) };
  if (jenis === "bulanLalu") {
    const akhir = geserTanggal(awalBulan(hariIni), -1);
    return { dari: awalBulan(akhir), sampai: akhir };
  }
  return { dari, sampai };
}

const pendek = (t: string) => {
  const [, m, d] = t.split("-");
  return `${Number(d)}/${Number(m)}`;
};

function Selisih({ nilai, kebalik = false, satuan = "poin" }: { nilai: number | null; kebalik?: boolean; satuan?: string }) {
  if (nilai === null) return <span className="an-delta">Belum ada pembanding</span>;
  if (nilai === 0) return <span className="an-delta">Sama dengan periode sebelumnya</span>;
  const naik = nilai > 0;
  const baik = kebalik ? !naik : naik;
  return (
    <span className={`an-delta ${baik ? "is-baik" : "is-buruk"}`}>
      {naik ? "▲" : "▼"} {String(Math.abs(nilai)).replace(".", ",")} {satuan} dibanding periode sebelumnya
    </span>
  );
}

function JamMasuk({ data, batas }: { data: HasilAnalitik["jamMasuk"]; batas: string }) {
  const maks = Math.max(1, ...data.map((d) => d.jumlah));
  const total = data.reduce((a, d) => a + d.jumlah, 0);
  if (!total) return <p className="empty"><b>Belum ada pindai masuk</b>Grafik muncul setelah ada kedatangan di rentang ini.</p>;
  return (
    <div className="an-hist" role="img" aria-label={`Sebaran jam kedatangan, ${total} pindai masuk`}>
      {data.map((d, i) => {
        const tepat = d.jumlah - d.terlambat;
        const akhir = i === data.length - 1;
        return (
          <div key={d.mulai} className="an-hist-col" title={`${d.mulai}${akhir ? " ke atas" : ""}: ${d.jumlah} siswa${d.terlambat ? `, ${d.terlambat} terlambat` : ""}`}>
            <div className="an-hist-bar" style={{ height: `${(d.jumlah / maks) * 100}%` }}>
              {d.terlambat ? <span className="an-hist-late" style={{ flexGrow: d.terlambat }} /> : null}
              {tepat ? <span className="an-hist-ok" style={{ flexGrow: tepat }} /> : null}
            </div>
            <span className={`an-hist-label ${d.mulai === batas ? "is-batas" : ""}`}>{i % 2 === 0 || d.mulai === batas ? d.mulai : ""}</span>
          </div>
        );
      })}
    </div>
  );
}

function puncak(data: HasilAnalitik["jamMasuk"]) {
  const p = data.reduce<HasilAnalitik["jamMasuk"][number] | null>((m, d) => (!m || d.jumlah > m.jumlah ? d : m), null);
  if (!p || !p.jumlah) return "";
  const [h, m] = p.mulai.split(":").map(Number);
  const akhir = `${String(h! + Math.floor((m! + 10) / 60)).padStart(2, "0")}:${String((m! + 10) % 60).padStart(2, "0")}`;
  return `Paling ramai ${p.mulai}–${akhir} (${p.jumlah} siswa). `;
}

function Mingguan({ data }: { data: HasilAnalitik["mingguan"] }) {
  const titik = data.filter((d) => d.tingkat !== null);
  if (titik.length < 2) return <p className="empty"><b>Butuh minimal dua minggu</b>Pilih rentang yang lebih panjang.</p>;
  const W = 320, H = 120, P = 18;
  const min = Math.max(0, Math.floor(Math.min(...titik.map((d) => d.tingkat!)) / 5) * 5 - 5);
  const x = (i: number) => P + (i * (W - P * 2)) / (titik.length - 1);
  const y = (v: number) => H - P - ((v - min) / (100 - min)) * (H - P * 2);
  const garis = titik.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.tingkat!).toFixed(1)}`).join(" ");
  return (
    <svg className="an-line" viewBox={`0 0 ${W} ${H + 14}`} role="img" aria-label="Tingkat kehadiran per minggu">
      {[min, (min + 100) / 2, 100].map((v) => (
        <g key={v}>
          <line x1={P} x2={W - P} y1={y(v)} y2={y(v)} className="grid-line" />
          <text x={0} y={y(v) + 3}>{Math.round(v)}</text>
        </g>
      ))}
      <path d={`${garis} L${x(titik.length - 1)},${H - P} L${x(0)},${H - P} Z`} className="an-area" />
      <path d={garis} className="an-stroke" />
      {titik.map((d, i) => (
        <g key={d.minggu}>
          <circle cx={x(i)} cy={y(d.tingkat!)} r={3.5} className="an-dot"><title>{`Minggu ${pendek(d.minggu)}: ${formatPersen(d.tingkat)}, terlambat ${formatPersen(d.persenTerlambat)}`}</title></circle>
          <text x={x(i)} y={H + 10} textAnchor="middle">{pendek(d.minggu)}</text>
        </g>
      ))}
    </svg>
  );
}

export function Analitik({ awal, kelas, hariIni, batasMasuk }: { awal: HasilAnalitik; kelas: { id: string; nama: string }[]; hariIni: string; batasMasuk: string }) {
  const toast = useToast();
  const [jenis, setJenis] = useState<Jenis>("4minggu");
  const [dari, setDari] = useState(awal.dari);
  const [sampai, setSampai] = useState(awal.sampai);
  const [kelasId, setKelasId] = useState("");
  const [data, setData] = useState(awal);
  const [memuat, setMemuat] = useState(false);
  const r = useMemo(() => rentang(jenis, hariIni, dari, sampai), [jenis, hariIni, dari, sampai]);
  const query = useMemo(() => {
    const q = new URLSearchParams({ dari: r.dari, sampai: r.sampai });
    if (kelasId) q.set("kelasId", kelasId);
    return q.toString();
  }, [r, kelasId]);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      setData(await api<HasilAnalitik>(`/api/v1/analitik?${query}`));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memuat analitik.", "error");
    } finally {
      setMemuat(false);
    }
  }, [query, toast]);

  useEffect(() => {
    if (query === `dari=${awal.dari}&sampai=${awal.sampai}`) return;
    void muat();
  }, [muat, query, awal.dari, awal.sampai]);

  const t = data.total;
  const maksHari = Math.max(1, ...data.polaHari.map((p) => p.persenTerlambat ?? 0));

  return (
    <div className="an" aria-busy={memuat}>
      <section className="card an-filter reveal" aria-label="Saringan analitik">
        <div className="toolbar">
          <div className="field field-seg">
            <span>Periode</span>
            <GlideSelect ariaLabel="Periode" value={jenis} onChange={setJenis} options={PILIHAN.map((p) => ({ value: p.k, label: p.l }))} />
          </div>
          {jenis === "rentang" ? (
            <>
              <label className="field"><span>Dari</span><input type="date" className="input" value={dari} max={sampai} onChange={(e) => e.target.value && setDari(e.target.value)} /></label>
              <label className="field"><span>Sampai</span><input type="date" className="input" value={sampai} min={dari} onChange={(e) => e.target.value && setSampai(e.target.value)} /></label>
            </>
          ) : null}
          {kelas.length > 1 ? (
            <label className="field">
              <span>Kelas</span>
              <select className="select" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
                <option value="">Semua kelas</option>
                {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </label>
          ) : null}
        </div>
        <p className="hint an-cakupan">
          {formatTanggalPanjang(data.dari)} – {formatTanggalPanjang(data.sampai)} · {data.jumlahHariEfektif} hari sekolah · {data.jumlahSiswa} siswa aktif
        </p>
      </section>

      <div className="bento an-bento">
        <section className="an-tile an-hero span-4 reveal" aria-labelledby="an-tingkat">
          <h2 id="an-tingkat" className="an-eyebrow">Tingkat kehadiran</h2>
          <p className="an-big">{formatPersen(data.tingkat)}</p>
          <Selisih nilai={data.selisihTingkat} />
          <dl className="an-hero-rinci">
            <div><dt>Hadir</dt><dd>{t.hadir}</dd></div>
            <div><dt>Izin</dt><dd>{t.izin}</dd></div>
            <div><dt>Sakit</dt><dd>{t.sakit}</dd></div>
            <div><dt title="Tanpa keterangan">TK</dt><dd>{t.tanpaKeterangan}</dd></div>
          </dl>
          <p className="an-rumus">Hadir ÷ (Hadir + Izin + Sakit + TK). TK = tanpa keterangan. Hari yang belum difinalisasi ({t.belum} sesi) tidak dihitung.</p>
        </section>

        <section className="an-tile span-4 reveal" aria-labelledby="an-telat">
          <h2 id="an-telat" className="an-eyebrow">Datang terlambat</h2>
          <p className="an-mid">{formatPersen(data.persenTerlambat)}</p>
          <p className="an-ket">{t.terlambat} dari {t.hadir} kedatangan lewat pukul {batasMasuk}</p>
          <Selisih nilai={data.selisihTerlambat} kebalik />
          <h3 className="an-sub">Per hari</h3>
          <ul className="an-hari">
            {data.polaHari.map((p) => (
              <li key={p.hari}>
                <span>{p.nama}</span>
                <span className="an-hari-bar"><i style={{ width: `${((p.persenTerlambat ?? 0) / maksHari) * 100}%` }} /></span>
                <b>{formatPersen(p.persenTerlambat)}</b>
              </li>
            ))}
          </ul>
        </section>

        <section className="an-tile span-4 reveal" aria-labelledby="an-minggu">
          <h2 id="an-minggu" className="an-eyebrow">Per minggu</h2>
          <Mingguan data={data.mingguan} />
          <table className="an-minggu">
            <thead><tr><th>Minggu</th><th>Kehadiran</th><th>Terlambat</th><th>TK</th></tr></thead>
            <tbody>
              {data.mingguan.slice(-5).map((m) => (
                <tr key={m.minggu}><td>{pendek(m.minggu)} · {m.jumlahHari} hr</td><td>{formatPersen(m.tingkat)}</td><td>{formatPersen(m.persenTerlambat)}</td><td>{m.tanpaKeterangan}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="an-tile span-8 reveal" aria-labelledby="an-jam">
          <div className="an-head">
            <h2 id="an-jam" className="an-eyebrow">Jam kedatangan</h2>
            <span className="legend"><span><i style={{ background: "var(--blue-500)" }} />Tepat waktu</span><span><i style={{ background: "#fb923c" }} />Terlambat</span></span>
          </div>
          <JamMasuk data={data.jamMasuk} batas={batasMasuk} />
          <p className="an-ket">{puncak(data.jamMasuk)}Per 10 menit; kolom terakhir menampung semua kedatangan setelahnya.</p>
        </section>

        <section className="an-tile span-4 reveal" aria-labelledby="an-kelas">
          <h2 id="an-kelas" className="an-eyebrow">Kelas</h2>
          {data.kelas.length ? (
            <ol className="an-kelas">
              {data.kelas.map((k) => (
                <li key={k.kelasId}>
                  <Link href={`/kelas/${k.kelasId}`}>{k.nama}</Link>
                  <span className="an-kelas-bar"><i style={{ width: `${k.tingkat ?? 0}%` }} /></span>
                  <b>{formatPersen(k.tingkat)}</b>
                </li>
              ))}
            </ol>
          ) : <p className="empty"><b>Tidak ada kelas</b></p>}
        </section>

        <section className="an-tile span-6 reveal" aria-labelledby="an-sering">
          <h2 id="an-sering" className="an-eyebrow">Paling sering terlambat</h2>
          {data.seringTerlambat.length ? (
            <ol className="an-list">
              {data.seringTerlambat.map((s) => (
                <li key={s.siswaId}>
                  <Link href={`/siswa/${s.siswaId}`} className="an-nama">{s.nama}<small>{s.kelas} · {s.nis}</small></Link>
                  <span className="an-angka"><b>{s.kali}×</b><small>rata-rata {s.rataMenit} mnt</small></span>
                </li>
              ))}
            </ol>
          ) : <p className="empty"><b>Tidak ada yang terlambat</b>Di rentang ini semua kedatangan tepat waktu.</p>}
        </section>

        <section className="an-tile span-6 reveal" aria-labelledby="an-perhatian">
          <h2 id="an-perhatian" className="an-eyebrow">Perlu ditindaklanjuti</h2>
          <p className="an-ket">3× tanpa keterangan, 5× terlambat, atau kehadiran di bawah 85%.</p>
          {data.perluPerhatian.length ? (
            <ol className="an-list">
              {data.perluPerhatian.map((s) => (
                <li key={s.siswaId}>
                  <Link href={`/siswa/${s.siswaId}`} className="an-nama">{s.nama}<small>{s.kelas} · {s.nis}</small></Link>
                  <span className="an-alasan">{s.alasan.map((a) => <span key={a} className="chip">{a}</span>)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="empty"><b>Tidak ada</b>Belum ada siswa yang melewati ambang di rentang ini.</p>}
          {data.jumlahPerluPerhatian > data.perluPerhatian.length ? (
            <p className="an-ket">Menampilkan {data.perluPerhatian.length} dari {data.jumlahPerluPerhatian} siswa, diurutkan dari kehadiran terendah. Daftar lengkap ada di Laporan per siswa.</p>
          ) : null}
        </section>
      </div>
    </div>
  );
}

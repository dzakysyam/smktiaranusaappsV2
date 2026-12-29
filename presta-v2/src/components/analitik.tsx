"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { HasilAnalitik } from "@/lib/layanan-analitik";
import { akhirBulan, awalBulan, formatTanggalPanjang, geserTanggal } from "@/domain/waktu";
import { GlideSelect } from "./bits/glide-select";
import { IkonUnduh } from "./ikon";
import { api, formatPersen, useToast } from "./ui";
import ActivityRibbon from "./bits/activity-ribbon";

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

function JamMasuk({ data }: { data: HasilAnalitik["jamMasuk"]; batas: string }) {
  const total = data.reduce((a, d) => a + d.jumlah, 0);
  if (!total) return <p className="empty"><b>Belum ada pindai masuk</b>Grafik muncul setelah ada kedatangan di rentang ini.</p>;
  return (
    <ActivityRibbon
      label="Sebaran jam kedatangan"
      unit="siswa"
      color="#ea580c"
      height={136}
      strokeWidth={2.25}
      rounded
      showGrid
      showDelta
      showRange
      data={data.map((d) => ({ label: d.mulai, value: d.jumlah }))}
    />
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
  return (
    <ActivityRibbon
      label="Kehadiran per minggu"
      unit="%"
      color="#1d4ed8"
      height={120}
      strokeWidth={2.25}
      rounded
      showGrid
      showDelta
      showRange
      data={titik.map((d) => ({ label: pendek(d.minggu), value: Math.round(d.tingkat ?? 0) }))}
    />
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
          <a
            className="btn btn-primary"
            style={{ marginLeft: "auto", alignSelf: "end" }}
            href={`/api/v1/dasbor/export-pptx?${query}`}
          >
            <IkonUnduh size={18} /> Unduh PowerPoint (.pptx)
          </a>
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

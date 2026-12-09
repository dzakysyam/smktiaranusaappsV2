"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import type { detailKelas } from "@/lib/layanan";
import type { StatusKehadiran, StatusTampil } from "@/domain/presensi";
import { LABEL_STATUS } from "@/domain/presensi";
import { IkonCari, IkonCentang, IkonCetak, IkonKunci } from "./ikon";
import { api, Dialog, formatPersen, StatusPill, useToast } from "./ui";

type Detail = Awaited<ReturnType<typeof detailKelas>>;
type Baris = Detail["siswa"][number];
type Filter = "SEMUA" | StatusTampil | "TERLAMBAT";

const FILTER: { v: Filter; l: string }[] = [
  { v: "SEMUA", l: "Semua" },
  { v: "BELUM_PRESENSI", l: "Belum" },
  { v: "HADIR", l: "Hadir" },
  { v: "TERLAMBAT", l: "Terlambat" },
  { v: "IZIN", l: "Izin" },
  { v: "SAKIT", l: "Sakit" },
  { v: "TANPA_KETERANGAN", l: "Tanpa Ket." },
];

export function DetailKelas({ awal }: { awal: Detail }) {
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState(awal);
  const [filter, setFilter] = useState<Filter>("SEMUA");
  const [cari, setCari] = useState("");
  const [ajukan, setAjukan] = useState<Baris | null>(null);
  const [koreksi, setKoreksi] = useState<Baris | null>(null);
  const [konfirmFinal, setKonfirmFinal] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [tolak, setTolak] = useState<Baris | null>(null);

  const muat = useCallback(async (tanggal = d.tanggal) => {
    const baru = await api<Detail>(`/api/v1/kelas?id=${d.kelas.id}&tanggal=${tanggal}`);
    setD(baru);
  }, [d.kelas.id, d.tanggal]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return d.siswa.filter((s) => {
      if (q && !s.nama.toLowerCase().includes(q) && !s.nis.toLowerCase().includes(q)) return false;
      if (filter === "SEMUA") return true;
      if (filter === "TERLAMBAT") return s.status === "HADIR" && s.terlambat;
      return s.status === filter;
    });
  }, [d.siswa, filter, cari]);

  const h = d.hitungan;
  const tercatat = h.total - h.belum;
  const pct = h.total ? Math.round((tercatat / h.total) * 100) : 0;
  const idxFilter = FILTER.findIndex((f) => f.v === filter);

  const putuskan = async (b: Baris, keputusan: "SETUJUI" | "TOLAK") => {
    if (!b.pengajuan) return;
    if (keputusan === "TOLAK") {
      setTolak(b);
      return;
    }
    const catatan: string | null = null;
    try {
      await api("/api/v1/pengajuan", { method: "PATCH", json: { id: b.pengajuan.id, keputusan, catatan } });
      toast(keputusan === "SETUJUI" ? `Pengajuan ${b.nama} diverifikasi.` : `Pengajuan ${b.nama} ditolak.`, "ok");
      await muat();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal.", "error");
    }
  };

  const finalisasi = async () => {
    setSibuk(true);
    try {
      const r = await api<{ dibuat: number }>("/api/v1/finalisasi", { method: "POST", json: { kelasId: d.kelas.id, tanggal: d.tanggal } });
      toast(`Kelas difinalisasi. ${r.dibuat} siswa menjadi Tanpa Keterangan.`, "ok");
      setKonfirmFinal(false);
      await muat();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memfinalisasi.", "error");
    } finally {
      setSibuk(false);
    }
  };

  return (
    <>
      <section className="hero-band reveal">
        <div className="kelas-hero">
          <div>
            <p className="dash-hello">Presensi kelas</p>
            <h2 className="dash-date">{d.kelas.nama}</h2>
            <div className="hero-meta">
              <span className="hero-pill">{d.labelTanggal}</span>
              {d.kelas.wali ? <span className="hero-pill">Wali: {d.kelas.wali}</span> : null}
              {d.jadwal && d.hariEfektif ? <span className="hero-pill">Batas masuk {d.jadwal.batasMasuk}</span> : null}
              {d.final ? <span className="hero-pill"><IkonKunci size={14} /> Final oleh {d.final.olehNama}</span> : null}
            </div>
          </div>
          <div className="kelas-hero-side">
            <label className="dash-tgl">
              <span className="sr-only">Tanggal</span>
              <input
                type="date"
                value={d.tanggal}
                max={d.hariIni}
                onChange={(e) => {
                  if (!e.target.value) return;
                  router.replace(`/kelas/${d.kelas.id}?tanggal=${e.target.value}`, { scroll: false });
                  void muat(e.target.value).catch((err) => toast(err instanceof Error ? err.message : "Gagal memuat.", "error"));
                }}
              />
            </label>
            <span className="kelas-hero-pct">{formatPersen(d.tingkat)}</span>
          </div>
        </div>
        {!d.hariEfektif ? <p className="dash-libur">{d.libur ? `Libur: ${d.libur}` : "Tidak ada jadwal presensi pada tanggal ini."}</p> : null}
      </section>

      <section className="card reveal" aria-label="Alur verifikasi">
        <div className="tahap3">
          <div className={`tahap${pct === 100 ? " is-done" : ""}`}>
            <span className="tahap-no">1</span>
            <div>
              <b>Pindai QR</b>
              <span>{tercatat} dari {h.total} siswa tercatat ({pct}%)</span>
              <span className="step-bar"><span style={{ width: `${pct}%` }} /></span>
            </div>
          </div>
          <div className={`tahap${d.pengajuanMenunggu ? " is-warn" : " is-done"}`}>
            <span className="tahap-no">2</span>
            <div>
              <b>Wali kelas</b>
              <span>{d.pengajuanMenunggu ? `${d.pengajuanMenunggu} izin/sakit menunggu verifikasi` : "Tidak ada pengajuan menunggu"}</span>
              <span className="step-bar"><span style={{ width: d.pengajuanMenunggu ? "45%" : "100%" }} /></span>
            </div>
          </div>
          <div className={`tahap${d.final ? " is-done" : ""}`}>
            <span className="tahap-no">3</span>
            <div>
              <b>Finalisasi guru piket</b>
              <span>{d.final ? `${new Date(d.final.pada).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} · ${d.final.jumlahTanpaKeterangan} tanpa keterangan` : "Belum difinalisasi"}</span>
              <span className="step-bar"><span style={{ width: d.final ? "100%" : "0%" }} /></span>
            </div>
          </div>
        </div>
        <div className="kelas-actions">
          {d.izin.finalisasi && !d.final && d.hariEfektif ? (
            <button type="button" className="btn btn-primary" onClick={() => setKonfirmFinal(true)} disabled={d.pengajuanMenunggu > 0} title={d.pengajuanMenunggu ? "Selesaikan pengajuan yang menunggu dulu" : undefined}>
              <IkonCentang size={18} /> Finalisasi kelas
            </button>
          ) : null}
          {d.izin.cetakKartu ? (
            <Link className="btn btn-secondary" href={`/kartu?kelas=${d.kelas.id}`}>
              <IkonCetak size={18} /> Cetak kartu QR kelas
            </Link>
          ) : null}
        </div>
      </section>

      <section className="card reveal" aria-label="Daftar siswa">
        <div className="toolbar" style={{ marginBottom: 14, justifyContent: "space-between" }}>
          <div className="segmented seg-wrap" role="group" aria-label="Saring status" style={{ ["--seg-i" as string]: idxFilter, ["--seg-n" as string]: FILTER.length }}>
            <span className="seg-thumb" aria-hidden="true" />
            {FILTER.map((f) => (
              <button key={f.v} type="button" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)}>
                {f.l}
              </button>
            ))}
          </div>
          <label className="search">
            <IkonCari size={18} />
            <span className="sr-only">Cari siswa</span>
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau NIS" />
          </label>
        </div>
        <div className="table-wrap">
          <table className="table table-kehadiran">
            <thead>
              <tr>
                <th>No</th>
                <th>NIS</th>
                <th>Nama siswa</th>
                <th>Status</th>
                <th>Masuk</th>
                <th>Pulang</th>
                <th>Keterangan</th>
                <th aria-label="Aksi" />
              </tr>
            </thead>
            <tbody>
              {tampil.map((s, i) => (
                <tr key={s.id}>
                  <td className="num">{i + 1}</td>
                  <td className="tabular">{s.nis}</td>
                  <td>
                    <Link href={`/siswa/${s.id}`} className="link-nama">{s.nama}</Link>
                  </td>
                  <td><StatusPill status={s.status} terlambat={s.terlambat} menit={s.menitTerlambat} /></td>
                  <td className="tabular">{s.jamMasuk ?? "–"}</td>
                  <td className="tabular">{s.jamPulang ?? "–"}</td>
                  <td className="ket">
                    {s.pengajuan && s.pengajuan.status === "DIAJUKAN" ? <span className="chip">{s.pengajuan.jenis === "SAKIT" ? "Sakit" : "Izin"} menunggu</span> : null}
                    {s.catatan ? <span className="ket-teks" title={s.catatan}>{s.catatan}</span> : null}
                  </td>
                  <td className="aksi">
                    {s.pengajuan?.status === "DIAJUKAN" && d.izin.verifikasi ? (
                      <>
                        <button type="button" className="btn btn-success btn-sm" onClick={() => void putuskan(s, "SETUJUI")}>Verifikasi</button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void putuskan(s, "TOLAK")}>Tolak</button>
                      </>
                    ) : null}
                    {d.izin.ajukan && !s.pengajuan && (s.status === "BELUM_PRESENSI" || s.status === "TANPA_KETERANGAN") && d.hariEfektif ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAjukan(s)}>Izin/Sakit</button>
                    ) : null}
                    {d.izin.koreksi ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setKoreksi(s)}>Koreksi</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!tampil.length ? <p className="empty"><b>Tidak ada siswa</b>Tidak ada yang cocok dengan saringan ini.</p> : null}
        </div>
      </section>

      <AjukanDialog baris={ajukan} tanggal={d.tanggal} onTutup={() => setAjukan(null)} onSelesai={() => void muat()} />
      <KoreksiDialog baris={koreksi} tanggal={d.tanggal} onTutup={() => setKoreksi(null)} onSelesai={() => void muat()} />
      <TolakDialog
        judul={tolak ? `Tolak pengajuan ${tolak.nama}` : ""}
        buka={tolak !== null}
        onTutup={() => setTolak(null)}
        onKirim={async (catatan) => {
          if (!tolak?.pengajuan) return;
          await api("/api/v1/pengajuan", { method: "PATCH", json: { id: tolak.pengajuan.id, keputusan: "TOLAK", catatan } });
          toast(`Pengajuan ${tolak.nama} ditolak.`, "ok");
          setTolak(null);
          await muat();
        }}
      />
      <Dialog buka={konfirmFinal} onTutup={() => setKonfirmFinal(false)} judul={`Finalisasi ${d.kelas.nama}?`}>
        <p className="hint" style={{ fontSize: 14 }}>
          {h.belum} siswa yang belum tercatat akan menjadi <b>Tanpa Keterangan</b>. Siswa yang datang setelah ini tetap bisa dipindai, dan perubahannya tercatat di jejak.
        </p>
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={() => setKonfirmFinal(false)}>Batal</button>
          <button type="button" className="btn btn-primary" onClick={() => void finalisasi()} disabled={sibuk} aria-busy={sibuk}>
            {sibuk ? "Memproses…" : "Ya, finalisasi"}
          </button>
        </div>
      </Dialog>
    </>
  );
}

function AjukanDialog({ baris, tanggal, onTutup, onSelesai }: { baris: Baris | null; tanggal: string; onTutup: () => void; onSelesai: () => void }) {
  const toast = useToast();
  const [jenis, setJenis] = useState<"IZIN" | "SAKIT">("SAKIT");
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  return (
    <Dialog buka={baris !== null} onTutup={onTutup} judul={baris ? `Izin/Sakit: ${baris.nama}` : ""}>
      <form
        className="dialog-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!baris) return;
          setSibuk(true);
          setGalat(null);
          try {
            const p = await api<{ status: string }>("/api/v1/pengajuan", { method: "POST", json: { siswaId: baris.id, tanggal, jenis, alasan } });
            toast(p.status === "DIVERIFIKASI" ? "Pengajuan tersimpan dan langsung terverifikasi." : "Pengajuan terkirim, menunggu verifikasi wali kelas.", "ok");
            setAlasan("");
            onTutup();
            onSelesai();
          } catch (err) {
            setGalat(err instanceof Error ? err.message : "Gagal mengirim.");
          } finally {
            setSibuk(false);
          }
        }}
      >
        <div className="segmented" role="group" aria-label="Jenis" style={{ ["--seg-i" as string]: jenis === "SAKIT" ? 0 : 1, ["--seg-n" as string]: 2 }}>
          <span className="seg-thumb" aria-hidden="true" />
          <button type="button" aria-pressed={jenis === "SAKIT"} onClick={() => setJenis("SAKIT")}>Sakit</button>
          <button type="button" aria-pressed={jenis === "IZIN"} onClick={() => setJenis("IZIN")}>Izin</button>
        </div>
        <label className="field">
          <span>Alasan (wajib)</span>
          <textarea className="textarea" value={alasan} onChange={(e) => setAlasan(e.target.value)} minLength={5} maxLength={500} required placeholder="Contoh: demam, surat dari orang tua menyusul" />
        </label>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={sibuk}>{sibuk ? "Mengirim…" : "Kirim pengajuan"}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function KoreksiDialog({ baris, tanggal, onTutup, onSelesai }: { baris: { id: string; nama: string; status: StatusTampil } | null; tanggal: string; onTutup: () => void; onSelesai: () => void }) {
  const toast = useToast();
  const [status, setStatus] = useState<StatusKehadiran>("HADIR");
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  return (
    <Dialog buka={baris !== null} onTutup={onTutup} judul={baris ? `Koreksi: ${baris.nama}` : ""}>
      <form
        className="dialog-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!baris) return;
          setSibuk(true);
          setGalat(null);
          try {
            await api("/api/v1/presensi/koreksi", { method: "POST", json: { siswaId: baris.id, tanggal, status, alasan } });
            toast(`Status ${baris.nama} dikoreksi menjadi ${LABEL_STATUS[status]}.`, "ok");
            setAlasan("");
            onTutup();
            onSelesai();
          } catch (err) {
            setGalat(err instanceof Error ? err.message : "Gagal menyimpan.");
          } finally {
            setSibuk(false);
          }
        }}
      >
        <p className="hint">Status sekarang: <b>{baris ? LABEL_STATUS[baris.status] : ""}</b> · tanggal {tanggal}. Koreksi tercatat di jejak atas nama Anda.</p>
        <label className="field">
          <span>Status baru</span>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value as StatusKehadiran)}>
            <option value="HADIR">Hadir</option>
            <option value="IZIN">Izin</option>
            <option value="SAKIT">Sakit</option>
            <option value="TANPA_KETERANGAN">Tanpa Keterangan</option>
          </select>
        </label>
        <label className="field">
          <span>Alasan koreksi (wajib)</span>
          <textarea className="textarea" value={alasan} onChange={(e) => setAlasan(e.target.value)} minLength={5} maxLength={500} required />
        </label>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Simpan koreksi"}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function TolakDialog({ buka, judul, onTutup, onKirim }: { buka: boolean; judul: string; onTutup: () => void; onKirim: (catatan: string) => Promise<void> }) {
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  return (
    <Dialog buka={buka} onTutup={onTutup} judul={judul}>
      <form
        className="dialog-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setSibuk(true);
          setGalat(null);
          try {
            await onKirim(catatan.trim());
            setCatatan("");
          } catch (err) {
            setGalat(err instanceof Error ? err.message : "Gagal.");
          } finally {
            setSibuk(false);
          }
        }}
      >
        <label className="field">
          <span>Alasan penolakan (wajib)</span>
          <textarea className="textarea" value={catatan} onChange={(e) => setCatatan(e.target.value)} minLength={3} maxLength={500} required />
        </label>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Batal</button>
          <button type="submit" className="btn btn-danger" disabled={sibuk}>{sibuk ? "Mengirim…" : "Tolak pengajuan"}</button>
        </div>
      </form>
    </Dialog>
  );
}

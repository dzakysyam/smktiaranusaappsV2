"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { daftarSiswaDenganKartu } from "@/lib/layanan";
import { IkonCari, IkonCetak, IkonQr, IkonUnduh } from "./ikon";
import { api, Dialog, useToast } from "./ui";
import { ImporDialog } from "./impor-dialog";

type Baris = Awaited<ReturnType<typeof daftarSiswaDenganKartu>>[number];
type Kelas = { id: string; nama: string };

export function DaftarSiswa({ awal, kelas, admin, bisaCetak }: { awal: Baris[]; kelas: Kelas[]; admin: boolean; bisaCetak: boolean }) {
  const toast = useToast();
  const [daftar, setDaftar] = useState(awal);
  const [kelasId, setKelasId] = useState("");
  const [cari, setCari] = useState("");
  const [status, setStatus] = useState("AKTIF");
  const [edit, setEdit] = useState<Partial<Baris> | null>(null);
  const [kartu, setKartu] = useState<{ s: Baris; aksi: "ganti" | "cabut" } | null>(null);
  const [imporBuka, setImporBuka] = useState(false);
  const [memuat, setMemuat] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const q = new URLSearchParams();
      if (kelasId) q.set("kelasId", kelasId);
      if (cari.trim()) q.set("cari", cari.trim());
      if (status) q.set("status", status);
      setDaftar(await api<Baris[]>(`/api/v1/siswa?${q}`));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memuat.", "error");
    } finally {
      setMemuat(false);
    }
  }, [kelasId, cari, status, toast]);

  useEffect(() => {
    const t = window.setTimeout(() => void muat(), cari ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [muat, cari]);

  const terbitkan = async (s: Baris) => {
    if (s.kartuAktif) return setKartu({ s, aksi: "ganti" });
    try {
      await api("/api/v1/kartu", { method: "POST", json: { aksi: "terbitkan", siswaId: s.id } });
      toast(`Kartu QR ${s.nama} diterbitkan.`, "ok");
      await muat();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal.", "error");
    }
  };

  const massal = async () => {
    try {
      const r = await api<{ dibuat: number; sudahAda: number }>("/api/v1/kartu", { method: "POST", json: { aksi: "massal", kelasId: kelasId || null } });
      toast(`${r.dibuat} kartu baru diterbitkan, ${r.sudahAda} sudah punya kartu.`, "ok");
      await muat();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal.", "error");
    }
  };

  const tanpaKartu = daftar.filter((s) => s.status === "AKTIF" && !s.kartuAktif).length;

  return (
    <>
      <section className="card reveal">
        <div className="toolbar">
          <label className="field">
            <span>Kelas</span>
            <select className="select" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
              <option value="">Semua kelas</option>
              {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Status</span>
            <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="AKTIF">Aktif</option>
              <option value="LULUS">Lulus</option>
              <option value="KELUAR">Keluar</option>
              <option value="">Semua</option>
            </select>
          </label>
          <label className="search" style={{ alignSelf: "end" }}>
            <IkonCari size={18} />
            <span className="sr-only">Cari</span>
            <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau NIS" />
          </label>
        </div>
        <div className="toolbar" style={{ marginTop: 12 }}>
          {admin ? <button type="button" className="btn btn-primary" onClick={() => setEdit({ status: "AKTIF", jenisKelamin: null, kelasId: kelasId || null })}>Tambah siswa</button> : null}
          {admin ? (
            <>
              <a className="btn btn-secondary" href="/api/v1/impor?template=siswa">
                <IkonUnduh size={18} /> Download Template
              </a>
              <button type="button" className="btn btn-secondary" onClick={() => setImporBuka(true)}>
                Import Data
              </button>
            </>
          ) : null}
          {admin && tanpaKartu ? (
            <button type="button" className="btn btn-secondary" onClick={() => void massal()}>
              <IkonQr size={18} /> Terbitkan {tanpaKartu} kartu yang belum ada
            </button>
          ) : null}
          {bisaCetak ? (
            <Link className="btn btn-secondary" href={kelasId ? `/kartu?kelas=${kelasId}` : "/kartu"}>
              <IkonCetak size={18} /> Cetak kartu {kelasId ? "kelas ini" : ""}
            </Link>
          ) : null}
          <span className="hint" style={{ marginLeft: "auto" }}>{memuat ? "Memuat…" : `${daftar.length} siswa`}</span>
        </div>
      </section>

      <section className="table-wrap reveal">
        <table className="table">
          <thead>
            <tr>
              <th>No</th>
              <th>NIS</th>
              <th>Nama siswa</th>
              <th>Kelas</th>
              <th>Kartu QR</th>
              <th aria-label="Aksi" />
            </tr>
          </thead>
          <tbody>
            {daftar.map((s, i) => (
              <tr key={s.id}>
                <td className="num">{i + 1}</td>
                <td className="tabular">{s.nis}</td>
                <td>
                  <Link className="link-nama" href={`/siswa/${s.id}`}>{s.nama}</Link>
                  {s.status !== "AKTIF" ? <span className="chip" style={{ marginLeft: 8 }}>{s.status === "LULUS" ? "Lulus" : "Keluar"}</span> : null}
                </td>
                <td>{s.kelasNama}</td>
                <td>
                  {s.kartuAktif ? (
                    <span className="st st-HADIR">Aktif sejak {new Date(s.kartuDibuat!).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" })}</span>
                  ) : (
                    <span className="st st-BELUM_PRESENSI">Belum ada</span>
                  )}
                </td>
                <td className="aksi">
                  {admin && s.status === "AKTIF" ? (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void terbitkan(s)}>{s.kartuAktif ? "Ganti kartu" : "Terbitkan"}</button>
                  ) : null}
                  {admin && s.kartuAktif ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setKartu({ s, aksi: "cabut" })}>Nonaktifkan</button> : null}
                  {bisaCetak && s.kartuAktif ? <Link className="btn btn-ghost btn-sm" href={`/kartu?siswa=${s.id}`}>Cetak</Link> : null}
                  {admin ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(s)}>Ubah</button> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!daftar.length ? <p className="empty"><b>Tidak ada siswa</b>Ubah saringan, atau impor data dari Presta lama.</p> : null}
      </section>

      <SiswaDialog data={edit} kelas={kelas} onTutup={() => setEdit(null)} onSelesai={() => void muat()} />
      <KartuDialog data={kartu} onTutup={() => setKartu(null)} onSelesai={() => void muat()} />
      <ImporDialog buka={imporBuka} jenis="siswa" onTutup={() => setImporBuka(false)} onSelesai={() => void muat()} />
    </>
  );
}

function SiswaDialog({ data, kelas, onTutup, onSelesai }: { data: Partial<Baris> | null; kelas: Kelas[]; onTutup: () => void; onSelesai: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<Partial<Baris>>({});
  const [galat, setGalat] = useState<string | null>(null);
  useEffect(() => {
    setF(data ?? {});
    setGalat(null);
  }, [data]);
  return (
    <Dialog buka={data !== null} onTutup={onTutup} judul={data?.id ? "Ubah data siswa" : "Tambah siswa"}>
      <form
        className="dialog-form"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/api/v1/siswa", {
              method: "POST",
              json: { ...(f.id ? { id: f.id } : {}), nis: f.nis ?? "", nama: f.nama ?? "", jenisKelamin: f.jenisKelamin ?? null, kelasId: f.kelasId || null, status: f.status ?? "AKTIF" },
            });
            toast("Data siswa tersimpan.", "ok");
            onTutup();
            onSelesai();
          } catch (err) {
            setGalat(err instanceof Error ? err.message : "Gagal menyimpan.");
          }
        }}
      >
        <div className="grid-2">
          <label className="field">
            <span>NIS</span>
            <input className="input" value={f.nis ?? ""} onChange={(e) => setF({ ...f, nis: e.target.value })} required maxLength={25} />
          </label>
          <label className="field">
            <span>Jenis kelamin</span>
            <select className="select" value={f.jenisKelamin ?? ""} onChange={(e) => setF({ ...f, jenisKelamin: (e.target.value || null) as "L" | "P" | null })}>
              <option value="">-</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </label>
        </div>
        <label className="field">
          <span>Nama lengkap</span>
          <input className="input" value={f.nama ?? ""} onChange={(e) => setF({ ...f, nama: e.target.value })} required maxLength={120} />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Kelas</span>
            <select className="select" value={f.kelasId ?? ""} onChange={(e) => setF({ ...f, kelasId: e.target.value || null })}>
              <option value="">Tanpa kelas</option>
              {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Status</span>
            <select className="select" value={f.status ?? "AKTIF"} onChange={(e) => setF({ ...f, status: e.target.value as Baris["status"] })}>
              <option value="AKTIF">Aktif</option>
              <option value="LULUS">Lulus</option>
              <option value="KELUAR">Keluar</option>
            </select>
          </label>
        </div>
        <p className="hint">Kartu siswa yang tidak aktif otomatis dinonaktifkan. Riwayat presensinya tetap tersimpan.</p>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Batal</button>
          <button type="submit" className="btn btn-primary">Simpan</button>
        </div>
      </form>
    </Dialog>
  );
}

function KartuDialog({ data, onTutup, onSelesai }: { data: { s: Baris; aksi: "ganti" | "cabut" } | null; onTutup: () => void; onSelesai: () => void }) {
  const toast = useToast();
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  useEffect(() => {
    setAlasan("");
    setGalat(null);
  }, [data]);
  return (
    <Dialog buka={data !== null} onTutup={onTutup} judul={data ? `${data.aksi === "ganti" ? "Ganti" : "Nonaktifkan"} kartu ${data.s.nama}` : ""}>
      <form
        className="dialog-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!data) return;
          try {
            await api("/api/v1/kartu", { method: "POST", json: { aksi: data.aksi === "ganti" ? "terbitkan" : "cabut", siswaId: data.s.id, alasan } });
            toast(data.aksi === "ganti" ? "Kartu baru diterbitkan. Kartu lama tidak bisa dipakai lagi." : "Kartu dinonaktifkan. Kartu ini tidak bisa dipakai memindai lagi.", "ok");
            onTutup();
            onSelesai();
          } catch (err) {
            setGalat(err instanceof Error ? err.message : "Gagal.");
          }
        }}
      >
        <p className="hint">{data?.aksi === "ganti" ? "Kartu lama langsung ditolak saat dipindai. Cetak kartu baru setelah ini." : "Siswa tidak bisa dipindai sampai kartu baru diterbitkan."}</p>
        <label className="field">
          <span>Alasan (wajib)</span>
          <input className="input" value={alasan} onChange={(e) => setAlasan(e.target.value)} minLength={3} maxLength={200} required placeholder="Contoh: kartu hilang" />
        </label>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Batal</button>
          <button type="submit" className={`btn ${data?.aksi === "cabut" ? "btn-danger" : "btn-primary"}`}>{data?.aksi === "ganti" ? "Terbitkan kartu baru" : "Nonaktifkan kartu"}</button>
        </div>
      </form>
    </Dialog>
  );
}

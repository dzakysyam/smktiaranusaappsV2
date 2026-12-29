"use client";

import { useCallback, useState } from "react";
import type { Jadwal } from "@/domain/presensi";
import { NAMA_HARI, formatTanggalPanjang } from "@/domain/waktu";
import type { HariLibur, Petugas, TahunAjaran } from "@/lib/store/types";
import { api, Dialog, useToast } from "./ui";
import { ImporDialog, type JenisImporUi } from "./impor-dialog";
import { PanelNotifikasi } from "./panel-notifikasi";
import { HoldButton } from "./bits/hold-button";
import { StackSettingsNav, type StackSettingsScreen } from "./ui/stack-settings";

type KelasP = { id: string; nama: string; waliUsername: string | null; aktif: boolean; jumlahSiswa: number };
type Data = { jadwal: Jadwal[]; libur: HariLibur[]; petugas: Petugas[]; kelas: KelasP[]; tahunAjaran: TahunAjaran[] };
type Tab = "jadwal" | "libur" | "petugas" | "kelas" | "tahun" | "notifikasi";
const TAB: { v: Tab; l: string }[] = [
  { v: "jadwal", l: "Jadwal" },
  { v: "libur", l: "Hari libur" },
  { v: "petugas", l: "Petugas" },
  { v: "kelas", l: "Kelas & wali" },
  { v: "tahun", l: "Tahun pelajaran" },
  { v: "notifikasi", l: "Notifikasi" },
];

export function Pengaturan({ awal }: { awal: Data }) {
  const toast = useToast();
  const [d, setD] = useState(awal);
  const muat = useCallback(async () => setD(await api<Data>("/api/v1/pengaturan")), []);
  const kirim = useCallback(
    async (json: Record<string, unknown>, pesan: string) => {
      await api("/api/v1/pengaturan", { method: "POST", json });
      toast(pesan, "ok");
      await muat();
    },
    [muat, toast],
  );

  const screens: StackSettingsScreen[] = [
    {
      id: "jadwal",
      group: "Operasional Presensi",
      title: "Jadwal & Jam Presensi",
      subtitle: "Atur jam masuk, batas terlambat, dan sesi pulang per hari sekolah",
      badge: `${d.jadwal.length} hari`,
      render: () => <JadwalPanel jadwal={d.jadwal} kirim={kirim} />,
    },
    {
      id: "libur",
      group: "Operasional Presensi",
      title: "Hari Libur Sekolah",
      subtitle: "Daftar tanggal merah & cuti bersama yang dikecualikan dari presensi",
      badge: `${d.libur.length} tanggal`,
      render: () => <LiburPanel libur={d.libur} kirim={kirim} />,
    },
    {
      id: "petugas",
      group: "Struktur & Kewenangan",
      title: "Petugas Piket & Akses",
      subtitle: "Kelola guru piket, wali kelas, dan kewenangan pemindaian QR",
      badge: `${d.petugas.length} petugas`,
      render: () => <PetugasPanel petugas={d.petugas} kelas={d.kelas} kirim={kirim} onRefresh={muat} />,
    },
    {
      id: "kelas",
      group: "Struktur & Kewenangan",
      title: "Kelas & Wali Kelas",
      subtitle: "Penugasan rombongan belajar serta wali kelas aktif",
      badge: `${d.kelas.length} kelas`,
      render: () => <KelasPanel kelas={d.kelas} kirim={kirim} onRefresh={muat} />,
    },
    {
      id: "impor-sql",
      group: "Migrasi Data Sekolah",
      title: "Import Data PRESTA Lama (.sql)",
      subtitle: "Impor data kelas, siswa, guru piket, sekretaris, tahun pelajaran, dan riwayat presensi dari presta.smktiaranusa.sch.id",
      badge: "CSV & SQL",
      render: () => <ImporSekolahPanel onRefresh={muat} />,
    },
    {
      id: "tahun",
      group: "Akademik & Notifikasi",
      title: "Tahun Pelajaran",
      subtitle: "Periode tahun ajaran aktif untuk arsip presensi",
      badge: `${d.tahunAjaran.length} periode`,
      render: () => <TahunPanel tahun={d.tahunAjaran} kirim={kirim} />,
    },
    {
      id: "notifikasi",
      group: "Akademik & Notifikasi",
      title: "Notifikasi Orang Tua",
      subtitle: "Pengaturan pengiriman pesan WhatsApp / email saat siswa terlambat atau alpa",
      badge: "WA / SMTP",
      render: () => <PanelNotifikasi />,
    },
  ];

  return (
    <StackSettingsNav
      rootTitle="Pengaturan PRESTA"
      rootSubtitle="Pilih kategori pengaturan di bawah untuk masuk ke rincian konfigurasi, lalu gunakan tombol Kembali untuk berpindah kategori."
      screens={screens}
    />
  );
}

type Kirim = (json: Record<string, unknown>, pesan: string) => Promise<void>;

function useAksi() {
  const toast = useToast();
  const [sibuk, setSibuk] = useState(false);
  const jalan = async (f: () => Promise<void>) => {
    setSibuk(true);
    try {
      await f();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal menyimpan.", "error");
    } finally {
      setSibuk(false);
    }
  };
  return { sibuk, jalan };
}

function JadwalPanel({ jadwal, kirim }: { jadwal: Jadwal[]; kirim: Kirim }) {
  const [j, setJ] = useState(jadwal);
  const { sibuk, jalan } = useAksi();
  const ubah = (hari: number, k: keyof Jadwal, v: string | boolean) => setJ((x) => x.map((r) => (r.hari === hari ? { ...r, [k]: v } : r)));
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Jadwal presensi per hari</h2>
          <p className="card-sub">Pindai masuk diterima sejak jam mulai. Lewat batas masuk, siswa tetap Hadir dengan tanda Terlambat. Sesi masuk ditutup saat sesi pulang dibuka.</p>
        </div>
      </div>
      <div className="jadwal-grid">
        {j.map((r) => (
          <div key={r.hari} className={`jadwal-hari${r.aktif ? "" : " is-off"}`}>
            <label className="jadwal-switch">
              <input type="checkbox" checked={r.aktif} onChange={(e) => ubah(r.hari, "aktif", e.target.checked)} />
              <b>{NAMA_HARI[r.hari]}</b>
              <span>{r.aktif ? "Sekolah" : "Libur"}</span>
            </label>
            {(["masukMulai", "batasMasuk", "pulangMulai", "pulangSelesai"] as const).map((k) => (
              <label key={k} className="field">
                <span>{{ masukMulai: "Mulai masuk", batasMasuk: "Batas terlambat", pulangMulai: "Mulai pulang", pulangSelesai: "Tutup pulang" }[k]}</span>
                <input type="time" className="input" value={r[k]} disabled={!r.aktif} onChange={(e) => ubah(r.hari, k, e.target.value)} />
              </label>
            ))}
          </div>
        ))}
      </div>
      <div className="alert" style={{ marginTop: 14, background: "var(--bg-subtle)", borderColor: "var(--border)" }}>
        <strong>Informasi Sistem:</strong> Hari Sabtu dan Minggu otomatis dianggap libur total oleh sistem sehingga pemindaian dan pengisian sekretaris terkunci otomatis.
      </div>
      <div className="dialog-foot" style={{ marginTop: 16 }}>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={sibuk}
          onClick={() =>
            setJ((prev) =>
              prev.map((r) => ({
                ...r,
                aktif: r.hari <= 5,
                masukMulai: "06:00",
                batasMasuk: r.hari === 1 || r.hari === 5 ? "07:40" : "07:10",
              })),
            )
          }
        >
          Terapkan Jam Sekolah (07:40 / 07:10)
        </button>
        <button type="button" className="btn btn-primary" disabled={sibuk} onClick={() => void jalan(() => kirim({ aksi: "jadwal", jadwal: j }, "Jadwal presensi tersimpan."))}>
          {sibuk ? "Menyimpan…" : "Simpan jadwal"}
        </button>
      </div>
    </section>
  );
}

function LiburPanel({ libur, kirim }: { libur: HariLibur[]; kirim: Kirim }) {
  const [tanggal, setTanggal] = useState("");
  const [ket, setKet] = useState("");
  const { sibuk, jalan } = useAksi();
  return (
    <div className="bento">
      <section className="card span-4">
        <h2 className="card-title">Tambah hari libur</h2>
        <form
          className="dialog-form"
          style={{ marginTop: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            void jalan(async () => {
              await kirim({ aksi: "libur", tanggal, keterangan: ket }, "Hari libur tersimpan.");
              setTanggal("");
              setKet("");
            });
          }}
        >
          <label className="field"><span>Tanggal</span><input type="date" className="input" value={tanggal} onChange={(e) => setTanggal(e.target.value)} required /></label>
          <label className="field"><span>Keterangan</span><input className="input" value={ket} onChange={(e) => setKet(e.target.value)} required minLength={3} maxLength={100} placeholder="Contoh: Libur semester ganjil" /></label>
          <button type="submit" className="btn btn-primary" disabled={sibuk}>Simpan</button>
        </form>
      </section>
      <section className="card span-8">
        <h2 className="card-title">Daftar hari libur</h2>
        <ul className="list-rapi">
          {libur.map((l) => (
            <li key={l.tanggal}>
              <span><b>{formatTanggalPanjang(l.tanggal)}</b><span className="hint">{l.keterangan}</span></span>
              <HoldButton keterangan={`Tahan 2 detik untuk menghapus hari libur ${formatTanggalPanjang(l.tanggal)}`} onConfirm={() => jalan(() => kirim({ aksi: "hapus-libur", tanggal: l.tanggal }, "Hari libur dihapus."))}>Tahan untuk hapus</HoldButton>
            </li>
          ))}
        </ul>
        {!libur.length ? <p className="empty"><b>Belum ada hari libur</b>Hari libur nasional dan sekolah tidak dihitung dalam laporan.</p> : null}
      </section>
    </div>
  );
}

function PetugasPanel({ petugas, kelas, kirim, onRefresh }: { petugas: Petugas[]; kelas: KelasP[]; kirim: Kirim; onRefresh: () => Promise<void> }) {
  const [edit, setEdit] = useState<Petugas | null>(null);
  const [imporBuka, setImporBuka] = useState(false);
  const { sibuk, jalan } = useAksi();
  const namaKelas = new Map(kelas.map((k) => [k.id, k.nama]));
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Petugas Presta</h2>
          <p className="card-sub">Tugas yang tidak ada di Humanis: Admin Presta, Guru Piket, dan Sekretaris Kelas. Isi dengan nama pengguna Humanis. Wali kelas diatur di tab Kelas & wali.</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <a className="btn btn-secondary" href="/api/v1/impor?template=petugas-xlsx">Template Excel (.xlsx)</a>
          <a className="btn btn-ghost" href="/api/v1/impor?template=petugas">Template CSV</a>
          <button type="button" className="btn btn-secondary" onClick={() => setImporBuka(true)}>Import Excel / CSV</button>
          <button type="button" className="btn btn-primary" onClick={() => setEdit({ username: "", nama: "", admin: false, piket: true, sekretarisKelasId: null, aktif: true })}>Tambah petugas</button>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table table-plain">
          <thead><tr><th>Nama pengguna</th><th>Nama</th><th>Tugas</th><th>Status</th><th aria-label="Aksi" /></tr></thead>
          <tbody>
            {petugas.map((p) => (
              <tr key={p.username}>
                <td className="tabular">{p.username}</td>
                <td>{p.nama}</td>
                <td>
                  {p.admin ? <span className="chip">Admin</span> : null} {p.piket ? <span className="chip">Guru piket</span> : null}{" "}
                  {p.sekretarisKelasId ? <span className="chip">Sekretaris {namaKelas.get(p.sekretarisKelasId) ?? ""}</span> : null}
                </td>
                <td>{p.aktif ? <span className="st st-HADIR">Aktif</span> : <span className="st st-BELUM_PRESENSI">Nonaktif</span>}</td>
                <td className="aksi"><button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(p)}>Ubah</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!petugas.length ? <p className="empty"><b>Belum ada petugas</b>Tambahkan guru piket dan sekretaris kelas.</p> : null}
      </div>
      <Dialog buka={edit !== null} onTutup={() => setEdit(null)} judul={edit?.username ? "Ubah petugas" : "Tambah petugas"}>
        {edit ? (
          <form
            className="dialog-form"
            onSubmit={(e) => {
              e.preventDefault();
              void jalan(async () => {
                await kirim({ aksi: "petugas", ...edit }, "Petugas tersimpan.");
                setEdit(null);
              });
            }}
          >
            <div className="grid-2">
              <label className="field"><span>Nama pengguna Humanis</span><input className="input" value={edit.username} onChange={(e) => setEdit({ ...edit, username: e.target.value })} required /></label>
              <label className="field"><span>Nama</span><input className="input" value={edit.nama} onChange={(e) => setEdit({ ...edit, nama: e.target.value })} required /></label>
            </div>
            <label className="cek"><input type="checkbox" checked={edit.piket} onChange={(e) => setEdit({ ...edit, piket: e.target.checked })} /> Guru piket (memindai QR, catat manual, finalisasi)</label>
            <label className="cek"><input type="checkbox" checked={edit.admin} onChange={(e) => setEdit({ ...edit, admin: e.target.checked })} /> Admin Presta (data siswa, kartu QR, pengaturan)</label>
            <label className="field">
              <span>Sekretaris kelas (khusus akun siswa)</span>
              <select className="select" value={edit.sekretarisKelasId ?? ""} onChange={(e) => setEdit({ ...edit, sekretarisKelasId: e.target.value || null })}>
                <option value="">Bukan sekretaris</option>
                {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </label>
            <label className="cek"><input type="checkbox" checked={edit.aktif} onChange={(e) => setEdit({ ...edit, aktif: e.target.checked })} /> Aktif</label>
            <div className="dialog-foot">
              <button type="button" className="btn btn-secondary" onClick={() => setEdit(null)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={sibuk}>Simpan</button>
            </div>
          </form>
        ) : null}
      </Dialog>
      <ImporDialog buka={imporBuka} jenis="petugas" onTutup={() => setImporBuka(false)} onSelesai={() => void onRefresh()} />
    </section>
  );
}

function KelasPanel({ kelas, kirim, onRefresh }: { kelas: KelasP[]; kirim: Kirim; onRefresh: () => Promise<void> }) {
  const [edit, setEdit] = useState<Partial<KelasP> | null>(null);
  const [imporBuka, setImporBuka] = useState(false);
  const { sibuk, jalan } = useAksi();
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Kelas dan wali kelas</h2>
          <p className="card-sub">Wali kelas diisi nama pengguna Humanis. Wali kelas melihat dan memverifikasi kelas binaannya.</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <a className="btn btn-secondary" href="/api/v1/impor?template=kelas-xlsx">Template Excel (.xlsx)</a>
          <a className="btn btn-ghost" href="/api/v1/impor?template=kelas">Template CSV</a>
          <button type="button" className="btn btn-secondary" onClick={() => setImporBuka(true)}>Import Excel / CSV</button>
          <button type="button" className="btn btn-primary" onClick={() => setEdit({ nama: "", waliUsername: null, aktif: true })}>Tambah kelas</button>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table table-plain">
          <thead><tr><th>Kelas</th><th>Wali kelas</th><th className="num">Siswa aktif</th><th>Status</th><th aria-label="Aksi" /></tr></thead>
          <tbody>
            {kelas.map((k) => (
              <tr key={k.id}>
                <td><b>{k.nama}</b></td>
                <td>{k.waliUsername ?? <span className="hint">Belum diatur</span>}</td>
                <td className="num">{k.jumlahSiswa}</td>
                <td>{k.aktif ? <span className="st st-HADIR">Aktif</span> : <span className="st st-BELUM_PRESENSI">Nonaktif</span>}</td>
                <td className="aksi"><button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(k)}>Ubah</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog buka={edit !== null} onTutup={() => setEdit(null)} judul={edit?.id ? "Ubah kelas" : "Tambah kelas"}>
        {edit ? (
          <form
            className="dialog-form"
            onSubmit={(e) => {
              e.preventDefault();
              void jalan(async () => {
                await kirim({ aksi: "kelas", ...(edit.id ? { id: edit.id } : {}), nama: edit.nama ?? "", waliUsername: edit.waliUsername || null, aktif: edit.aktif ?? true }, "Kelas tersimpan.");
                setEdit(null);
              });
            }}
          >
            <label className="field"><span>Nama kelas</span><input className="input" value={edit.nama ?? ""} onChange={(e) => setEdit({ ...edit, nama: e.target.value })} required placeholder="Contoh: X TJKT 1" /></label>
            <label className="field"><span>Nama pengguna Humanis wali kelas</span><input className="input" value={edit.waliUsername ?? ""} onChange={(e) => setEdit({ ...edit, waliUsername: e.target.value })} /></label>
            <label className="cek"><input type="checkbox" checked={edit.aktif ?? true} onChange={(e) => setEdit({ ...edit, aktif: e.target.checked })} /> Kelas aktif</label>
            <div className="dialog-foot">
              <button type="button" className="btn btn-secondary" onClick={() => setEdit(null)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={sibuk}>Simpan</button>
            </div>
          </form>
        ) : null}
      </Dialog>
      <ImporDialog buka={imporBuka} jenis="kelas" onTutup={() => setImporBuka(false)} onSelesai={() => void onRefresh()} />
    </section>
  );
}

function ImporSekolahPanel({ onRefresh }: { onRefresh: () => Promise<void> }) {
  const [imporJenis, setImporJenis] = useState<JenisImporUi | null>(null);
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Impor Data Langsung (Excel, CSV &amp; Backup SQL PRESTA Lama)</h2>
          <p className="card-sub">Unggah data asli SMK Tiara Nusa One dalam format Excel (.xlsx — direkomendasikan), CSV, atau dump SQL presta.smktiaranusa.sch.id.</p>
        </div>
      </div>
      <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" className="btn btn-primary" onClick={() => setImporJenis("siswa")}>
            Import Siswa (Excel / CSV)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setImporJenis("petugas")}>
            Import Guru &amp; Petugas (Excel / CSV)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setImporJenis("kelas")}>
            Import Kelas &amp; Wali (Excel / CSV)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setImporJenis("sql-lama")}>
            Import Dump MySQL (.sql)
          </button>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <span className="hint" style={{ marginRight: 4 }}>Template Excel (Direkomendasikan):</span>
          <a className="btn btn-secondary btn-sm" href="/api/v1/impor?template=siswa-xlsx">Siswa (.xlsx)</a>
          <a className="btn btn-secondary btn-sm" href="/api/v1/impor?template=petugas-xlsx">Petugas (.xlsx)</a>
          <a className="btn btn-secondary btn-sm" href="/api/v1/impor?template=kelas-xlsx">Kelas (.xlsx)</a>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <span className="hint" style={{ marginRight: 4 }}>Template CSV:</span>
          <a className="btn btn-ghost btn-sm" href="/api/v1/impor?template=siswa">Siswa (.csv)</a>
          <a className="btn btn-ghost btn-sm" href="/api/v1/impor?template=petugas">Petugas (.csv)</a>
          <a className="btn btn-ghost btn-sm" href="/api/v1/impor?template=kelas">Kelas (.csv)</a>
        </div>
      </div>
      {imporJenis ? (
        <ImporDialog buka jenis={imporJenis} onTutup={() => setImporJenis(null)} onSelesai={() => void onRefresh()} />
      ) : null}
    </section>
  );
}

function TahunPanel({ tahun, kirim }: { tahun: TahunAjaran[]; kirim: Kirim }) {
  const [f, setF] = useState({ nama: "", mulai: "", selesai: "", aktif: true });
  const { sibuk, jalan } = useAksi();
  return (
    <div className="bento">
      <section className="card span-4">
        <h2 className="card-title">Tambah tahun pelajaran</h2>
        <form
          className="dialog-form"
          style={{ marginTop: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            void jalan(async () => {
              await kirim({ aksi: "tahun-ajaran", ...f }, "Tahun pelajaran tersimpan.");
              setF({ nama: "", mulai: "", selesai: "", aktif: true });
            });
          }}
        >
          <label className="field"><span>Nama</span><input className="input" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} required placeholder="2026/2027" /></label>
          <div className="grid-2">
            <label className="field"><span>Mulai</span><input type="date" className="input" value={f.mulai} onChange={(e) => setF({ ...f, mulai: e.target.value })} required /></label>
            <label className="field"><span>Selesai</span><input type="date" className="input" value={f.selesai} onChange={(e) => setF({ ...f, selesai: e.target.value })} required /></label>
          </div>
          <label className="cek"><input type="checkbox" checked={f.aktif} onChange={(e) => setF({ ...f, aktif: e.target.checked })} /> Jadikan tahun aktif</label>
          <button type="submit" className="btn btn-primary" disabled={sibuk}>Simpan</button>
        </form>
      </section>
      <section className="card span-8">
        <h2 className="card-title">Daftar tahun pelajaran</h2>
        <ul className="list-rapi">
          {tahun.map((t) => (
            <li key={t.id}>
              <span><b>{t.nama}</b><span className="hint">{t.mulai} s.d. {t.selesai}</span></span>
              {t.aktif ? (
                <span className="st st-HADIR">Aktif</span>
              ) : (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void jalan(() => kirim({ aksi: "tahun-ajaran", id: t.id, nama: t.nama, mulai: t.mulai, selesai: t.selesai, aktif: true }, `${t.nama} diaktifkan.`))}>
                  Aktifkan
                </button>
              )}
            </li>
          ))}
        </ul>
        {!tahun.length ? <p className="empty"><b>Belum ada tahun pelajaran</b>Tambahkan, atau impor dari Presta lama.</p> : null}
      </section>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { daftarSiswaDenganKartu } from "@/lib/layanan";
import { IkonCari, IkonCetak, IkonQr, IkonUnduh } from "./ikon";
import { api, Dialog, useToast } from "./ui";
import { ImporDialog } from "./impor-dialog";

type Baris = Awaited<ReturnType<typeof daftarSiswaDenganKartu>>[number];
type Kelas = { id: string; nama: string };
type PratinjauQr = { siswaId: string; nama: string; nis: string; kelas: string | null; dibuatPada: string | null; svg: string | null; ada?: boolean };

export function DaftarSiswa({ awal, kelas, admin, bisaCetak }: { awal: Baris[]; kelas: Kelas[]; admin: boolean; bisaCetak: boolean }) {
  const toast = useToast();
  const [daftar, setDaftar] = useState(awal);
  const [ringkasKelas, setRingkasKelas] = useState<Record<string, number>>(() => {
    const m: Record<string, number> = {};
    for (const s of awal) if (s.kelasId) m[s.kelasId] = (m[s.kelasId] ?? 0) + 1;
    return m;
  });
  const [totalSemua, setTotalSemua] = useState(awal.length);
  const [kelasId, setKelasId] = useState("");
  const [cari, setCari] = useState("");
  const [status, setStatus] = useState("AKTIF");
  const [perHalaman, setPerHalaman] = useState<number>(25);
  const [halaman, setHalaman] = useState(1);
  const [dipilih, setDipilih] = useState<string[]>([]);
  const [edit, setEdit] = useState<Partial<Baris> | null>(null);
  const [kartu, setKartu] = useState<{ s: Baris; aksi: "cabut" } | null>(null);
  const [hapusKonf, setHapusKonf] = useState<Baris[] | null>(null);
  const [qrModal, setQrModal] = useState<PratinjauQr | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [imporBuka, setImporBuka] = useState(false);
  const [memuat, setMemuat] = useState(false);
  const pertama = useRef(true);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const q = new URLSearchParams();
      if (kelasId) q.set("kelasId", kelasId);
      if (cari.trim()) q.set("cari", cari.trim());
      if (status) q.set("status", status);
      const rows = await api<Baris[]>(`/api/v1/siswa?${q}`);
      setDaftar(rows);
      setHalaman(1);
      setDipilih((prev) => prev.filter((id) => rows.some((r) => r.id === id)));
      if (!kelasId && !cari.trim() && status === "AKTIF") {
        const m: Record<string, number> = {};
        for (const s of rows) if (s.kelasId) m[s.kelasId] = (m[s.kelasId] ?? 0) + 1;
        setRingkasKelas(m);
        setTotalSemua(rows.length);
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memuat.", "error");
    } finally {
      setMemuat(false);
    }
  }, [kelasId, cari, status, toast]);

  useEffect(() => {
    if (pertama.current) {
      pertama.current = false;
      return;
    }
    const t = window.setTimeout(() => void muat(), cari ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [muat, cari]);

  const bukaQr = useCallback(async (s: Pick<Baris, "id" | "nama" | "nis" | "kelasNama">) => {
    setQrLoading(true);
    setQrModal({ siswaId: s.id, nama: s.nama, nis: s.nis, kelas: s.kelasNama, dibuatPada: null, svg: null });
    try {
      const res = await api<PratinjauQr>(`/api/v1/kartu?siswaId=${encodeURIComponent(s.id)}`);
      setQrModal(res);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memuat QR siswa.", "error");
      setQrModal(null);
    } finally {
      setQrLoading(false);
    }
  }, [toast]);

  const terbitkan = async (s: Baris, bukaPratinjau = true) => {
    setQrLoading(true);
    try {
      const r = await api<{ siswaId: string; dibuatPada: string; menggantikan: boolean; svg: string | null; nama: string | null; nis: string | null; kelas: string | null }>("/api/v1/kartu", {
        method: "POST",
        json: { aksi: "terbitkan", siswaId: s.id, alasan: s.kartuAktif ? "Generate ulang kartu QR" : null },
      });
      toast(r.menggantikan ? `QR baru ${s.nama} diterbitkan & QR lama dinonaktifkan.` : `Kartu QR ${s.nama} diterbitkan.`, "ok");
      await muat();
      if (bukaPratinjau) {
        setQrModal({
          siswaId: s.id,
          nama: r.nama ?? s.nama,
          nis: r.nis ?? s.nis,
          kelas: r.kelas ?? s.kelasNama,
          dibuatPada: r.dibuatPada,
          svg: r.svg,
          ada: true,
        });
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal menerbitkan kartu.", "error");
    } finally {
      setQrLoading(false);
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
  const totalHal = perHalaman === 0 ? 1 : Math.max(1, Math.ceil(daftar.length / perHalaman));
  const halAktif = Math.min(halaman, totalHal);
  const barisTampil = useMemo(() => {
    if (perHalaman === 0) return daftar;
    const mulai = (halAktif - 1) * perHalaman;
    return daftar.slice(mulai, mulai + perHalaman);
  }, [daftar, perHalaman, halAktif]);

  const dipilihSet = new Set(dipilih);
  const semuaDiHalamanTerpilih = barisTampil.length > 0 && barisTampil.every((b) => dipilihSet.has(b.id));
  const pilihObjek = daftar.filter((s) => dipilihSet.has(s.id));

  return (
    <>
      <section className="card reveal">
        <div className="toolbar">
          <label className="field">
            <span>Filter Berdasarkan Kelas</span>
            <select className="select" value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
              <option value="">Semua kelas ({totalSemua} Siswa)</option>
              {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama} ({ringkasKelas[k.id] ?? 0} Siswa)</option>)}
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
          <label className="field" style={{ maxWidth: 150 }}>
            <span>Tampilkan</span>
            <select className="select" value={perHalaman} onChange={(e) => { setPerHalaman(Number(e.target.value)); setHalaman(1); }}>
              <option value={25}>25 data</option>
              <option value={50}>50 data</option>
              <option value={100}>100 data</option>
              <option value={0}>Semua data</option>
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
              <button type="button" className="btn btn-secondary" onClick={() => setImporBuka(true)}>
                Import Excel / CSV
              </button>
              <a className="btn btn-secondary" href="/api/v1/impor?template=siswa-xlsx">
                <IkonUnduh size={18} /> Template Excel
              </a>
            </>
          ) : null}
          {admin && tanpaKartu ? (
            <button type="button" className="btn btn-secondary" onClick={() => void massal()}>
              <IkonQr size={18} /> Terbitkan {tanpaKartu} QR belum ada
            </button>
          ) : null}
          {bisaCetak ? (
            <Link
              className="btn btn-secondary"
              href={dipilih.length ? `/kartu?ids=${encodeURIComponent(dipilih.join(","))}` : kelasId ? `/kartu?kelas=${kelasId}` : "/kartu"}
            >
              <IkonCetak size={18} /> {dipilih.length ? `Cetak terpilih (${dipilih.length})` : `Cetak kartu ${kelasId ? "kelas ini" : ""}`}
            </Link>
          ) : null}
          {admin && dipilih.length ? (
            <button type="button" className="btn btn-danger" onClick={() => setHapusKonf(pilihObjek)}>
              Hapus terpilih ({dipilih.length})
            </button>
          ) : null}
          <span className="hint" style={{ marginLeft: "auto" }}>{memuat ? "Memuat…" : `${daftar.length} siswa`}</span>
        </div>
      </section>

      <section className="table-wrap reveal">
        <table className="table">
          <thead>
            <tr>
              <th style={{ width: 36, textAlign: "center" }}>
                <input
                  type="checkbox"
                  aria-label="Pilih semua siswa di halaman ini"
                  checked={semuaDiHalamanTerpilih}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setDipilih((prev) => [...new Set([...prev, ...barisTampil.map((b) => b.id)])]);
                    } else {
                      const onPage = new Set(barisTampil.map((b) => b.id));
                      setDipilih((prev) => prev.filter((id) => !onPage.has(id)));
                    }
                  }}
                />
              </th>
              <th>No</th>
              <th>NIS</th>
              <th>Nama siswa</th>
              <th>Kelas</th>
              <th>Kartu QR</th>
              <th aria-label="Aksi" />
            </tr>
          </thead>
          <tbody>
            {barisTampil.map((s, i) => {
              const noUrut = (perHalaman === 0 ? 0 : (halAktif - 1) * perHalaman) + i + 1;
              return (
                <tr key={s.id}>
                  <td style={{ textAlign: "center" }}>
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${s.nama}`}
                      checked={dipilihSet.has(s.id)}
                      onChange={(e) => {
                        setDipilih((prev) => (e.target.checked ? [...prev, s.id] : prev.filter((x) => x !== s.id)));
                      }}
                    />
                  </td>
                  <td className="num">{noUrut}</td>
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
                    {s.kartuAktif ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => void bukaQr(s)}>
                        Lihat QR
                      </button>
                    ) : admin && s.status === "AKTIF" ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => void terbitkan(s, true)}>
                        Generate QR
                      </button>
                    ) : null}
                    {admin && s.status === "AKTIF" && s.kartuAktif ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void terbitkan(s, true)}>
                        Generate ulang
                      </button>
                    ) : null}
                    {bisaCetak && s.kartuAktif ? <Link className="btn btn-ghost btn-sm" href={`/kartu?siswa=${s.id}`}>Cetak</Link> : null}
                    {admin && s.kartuAktif ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setKartu({ s, aksi: "cabut" })}>Nonaktifkan</button> : null}
                    {admin ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(s)}>Ubah</button> : null}
                    {admin ? <button type="button" className="btn btn-ghost btn-sm" style={{ color: "var(--alpa)" }} onClick={() => setHapusKonf([s])}>Hapus</button> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!daftar.length ? <p className="empty"><b>Tidak ada siswa</b>Tambahkan siswa baru atau impor data dari Excel / CSV / PRESTA lama.</p> : null}
        {perHalaman > 0 && daftar.length > perHalaman ? (
          <div className="toolbar" style={{ padding: "12px 16px", borderTop: "1px solid var(--border)", justifyContent: "space-between" }}>
            <span className="hint">
              Menampilkan {(halAktif - 1) * perHalaman + 1} - {Math.min(halAktif * perHalaman, daftar.length)} dari {daftar.length} data
            </span>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <button type="button" className="btn btn-secondary btn-sm" disabled={halAktif <= 1} onClick={() => setHalaman((h) => Math.max(1, h - 1))}>
                Sebelumnya
              </button>
              <span className="chip">Hal {halAktif} / {totalHal}</span>
              <button type="button" className="btn btn-secondary btn-sm" disabled={halAktif >= totalHal} onClick={() => setHalaman((h) => Math.min(totalHal, h + 1))}>
                Berikutnya
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <SiswaDialog
        data={edit}
        kelas={kelas}
        onTutup={() => setEdit(null)}
        onSelesai={async (siswaBaru) => {
          await muat();
          if (siswaBaru && siswaBaru.status === "AKTIF") {
            void bukaQr({
              id: siswaBaru.id,
              nama: siswaBaru.nama,
              nis: siswaBaru.nis,
              kelasNama: kelas.find((k) => k.id === siswaBaru.kelasId)?.nama ?? "-",
            });
          }
        }}
      />
      <QrPreviewDialog
        data={qrModal}
        loading={qrLoading}
        admin={admin}
        bisaCetak={bisaCetak}
        onTutup={() => setQrModal(null)}
        onGenerateUlang={async (siswaId) => {
          const target = daftar.find((x) => x.id === siswaId);
          if (target) {
            await terbitkan(target, true);
          } else if (qrModal) {
            setQrLoading(true);
            try {
              const r = await api<{ dibuatPada: string; svg: string | null }>("/api/v1/kartu", {
                method: "POST",
                json: { aksi: "terbitkan", siswaId, alasan: "Generate ulang kartu QR" },
              });
              setQrModal((prev) => (prev ? { ...prev, dibuatPada: r.dibuatPada, svg: r.svg, ada: true } : prev));
              toast("QR baru diterbitkan & QR lama otomatis dinonaktifkan.", "ok");
              await muat();
            } catch (e) {
              toast(e instanceof Error ? e.message : "Gagal generate ulang.", "error");
            } finally {
              setQrLoading(false);
            }
          }
        }}
      />
      <KartuDialog data={kartu} onTutup={() => setKartu(null)} onSelesai={() => void muat()} />
      <HapusDialog
        daftar={hapusKonf}
        onTutup={() => setHapusKonf(null)}
        onSelesai={async () => {
          setDipilih((prev) => prev.filter((id) => !(hapusKonf ?? []).some((x) => x.id === id)));
          await muat();
        }}
      />
      <ImporDialog buka={imporBuka} jenis="siswa" onTutup={() => setImporBuka(false)} onSelesai={() => void muat()} />
    </>
  );
}

function QrPreviewDialog({
  data,
  loading,
  admin,
  bisaCetak,
  onTutup,
  onGenerateUlang,
}: {
  data: PratinjauQr | null;
  loading: boolean;
  admin: boolean;
  bisaCetak: boolean;
  onTutup: () => void;
  onGenerateUlang: (siswaId: string) => Promise<void>;
}) {
  return (
    <Dialog buka={data !== null} onTutup={onTutup} judul={data ? `Kartu QR · ${data.nama}` : "Kartu QR"}>
      <div className="dialog-form" style={{ alignItems: "center", textAlign: "center" }}>
        {loading && !data?.svg ? (
          <p className="hint" style={{ padding: "24px 0" }}>Memuat QR Code siswa…</p>
        ) : data?.svg ? (
          <div style={{ border: "1px solid var(--border)", borderRadius: 16, padding: 16, background: "#ffffff", color: "#0f2547", maxWidth: 280, width: "100%" }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".04em", color: "#1d4ed8", marginBottom: 8 }}>SMK TIARA NUSA ONE · PRESTA</div>
            <div style={{ width: 180, height: 180, margin: "0 auto" }} dangerouslySetInnerHTML={{ __html: data.svg }} />
            <div style={{ marginTop: 10 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{data.nama}</div>
              <div style={{ fontSize: 12, color: "#334155" }}>{data.kelas ?? "-"} · NIS {data.nis}</div>
              {data.dibuatPada ? (
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
                  Aktif sejak {new Date(data.dibuatPada).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="hint" style={{ padding: "16px 0" }}>Siswa belum memiliki kartu QR aktif. Klik Generate QR di bawah untuk menerbitkan.</p>
        )}
        <div className="dialog-foot" style={{ width: "100%", justifyContent: "center" }}>
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Tutup</button>
          {admin && data ? (
            <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => void onGenerateUlang(data.siswaId)}>
              <IkonQr size={16} /> {loading ? "Memproses…" : data.svg ? "Generate ulang QR" : "Generate QR"}
            </button>
          ) : null}
          {bisaCetak && data?.svg ? (
            <Link className="btn btn-primary" href={`/kartu?siswa=${data.siswaId}`}>
              <IkonCetak size={16} /> Cetak kartu
            </Link>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}

function SiswaDialog({
  data,
  kelas,
  onTutup,
  onSelesai,
}: {
  data: Partial<Baris> | null;
  kelas: Kelas[];
  onTutup: () => void;
  onSelesai: (siswaBaru?: { id: string; nis: string; nama: string; kelasId: string | null; status: string }) => Promise<void> | void;
}) {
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
            const res = await api<{ id: string; nis: string; nama: string; kelasId: string | null; status: string }>("/api/v1/siswa", {
              method: "POST",
              json: { ...(f.id ? { id: f.id } : {}), nis: f.nis ?? "", nama: f.nama ?? "", jenisKelamin: f.jenisKelamin ?? null, kelasId: f.kelasId || null, status: f.status ?? "AKTIF" },
            });
            toast(f.id ? "Data siswa diperbarui." : "Siswa ditambahkan & kartu QR otomatis diterbitkan.", "ok");
            onTutup();
            await onSelesai(f.id ? undefined : res);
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
        <p className="hint">Siswa berstatus Aktif otomatis dibuatkan Kartu QR baru. Siswa nonaktif otomatis dicabut kartunya.</p>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Batal</button>
          <button type="submit" className="btn btn-primary">Simpan</button>
        </div>
      </form>
    </Dialog>
  );
}

function HapusDialog({ daftar, onTutup, onSelesai }: { daftar: Baris[] | null; onTutup: () => void; onSelesai: () => Promise<void> }) {
  const toast = useToast();
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  return (
    <Dialog buka={Boolean(daftar && daftar.length)} onTutup={onTutup} judul={daftar && daftar.length > 1 ? `Hapus ${daftar.length} siswa?` : `Hapus siswa ${daftar?.[0]?.nama ?? ""}?`}>
      <div className="dialog-form">
        <p className="hint">Data siswa beserta kartu QR dan catatan presensi terkait akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.</p>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Batal</button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={sibuk}
            onClick={async () => {
              if (!daftar?.length) return;
              setSibuk(true);
              setGalat(null);
              try {
                const r = await api<{ terhapus: number }>("/api/v1/siswa", { method: "DELETE", json: { ids: daftar.map((s) => s.id) } });
                toast(`${r.terhapus} data siswa dihapus.`, "ok");
                onTutup();
                await onSelesai();
              } catch (e) {
                setGalat(e instanceof Error ? e.message : "Gagal menghapus.");
              } finally {
                setSibuk(false);
              }
            }}
          >
            {sibuk ? "Menghapus…" : "Ya, hapus"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function KartuDialog({ data, onTutup, onSelesai }: { data: { s: Baris; aksi: "cabut" } | null; onTutup: () => void; onSelesai: () => void }) {
  const toast = useToast();
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  useEffect(() => {
    setAlasan("");
    setGalat(null);
  }, [data]);
  return (
    <Dialog buka={data !== null} onTutup={onTutup} judul={data ? `Nonaktifkan kartu ${data.s.nama}` : ""}>
      <form
        className="dialog-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!data) return;
          try {
            await api("/api/v1/kartu", { method: "POST", json: { aksi: "cabut", siswaId: data.s.id, alasan } });
            toast("Kartu dinonaktifkan. Kartu ini tidak bisa dipakai memindai lagi.", "ok");
            onTutup();
            onSelesai();
          } catch (err) {
            setGalat(err instanceof Error ? err.message : "Gagal.");
          }
        }}
      >
        <p className="hint">Siswa tidak bisa dipindai sampai kartu baru diterbitkan.</p>
        <label className="field">
          <span>Alasan (wajib)</span>
          <input className="input" value={alasan} onChange={(e) => setAlasan(e.target.value)} minLength={3} maxLength={200} required placeholder="Contoh: kartu hilang" />
        </label>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Batal</button>
          <button type="submit" className="btn btn-danger">Nonaktifkan kartu</button>
        </div>
      </form>
    </Dialog>
  );
}

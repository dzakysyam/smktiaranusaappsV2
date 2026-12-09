"use client";

import { useCallback, useEffect, useState } from "react";
import type { daftarPengajuan } from "@/lib/layanan";
import { formatTanggalPanjang } from "@/domain/waktu";
import { TolakDialog } from "./detail-kelas";
import { api, CariSiswa, useToast, type SiswaSaran } from "./ui";

type Item = Awaited<ReturnType<typeof daftarPengajuan>>[number];
type Tab = "DIAJUKAN" | "DIVERIFIKASI" | "DITOLAK" | "SEMUA";
const TAB: { v: Tab; l: string }[] = [
  { v: "DIAJUKAN", l: "Menunggu" },
  { v: "DIVERIFIKASI", l: "Diverifikasi" },
  { v: "DITOLAK", l: "Ditolak" },
  { v: "SEMUA", l: "Semua" },
];

export function Pengajuan({ awal, bisaAjukan, hariIni, kelasSaya }: { awal: Item[]; bisaAjukan: boolean; hariIni: string; kelasSaya: string | null }) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("DIAJUKAN");
  const [daftar, setDaftar] = useState(awal);
  const [tolak, setTolak] = useState<Item | null>(null);
  const [memuat, setMemuat] = useState(false);

  const muat = useCallback(async (t: Tab) => {
    setMemuat(true);
    try {
      setDaftar(await api<Item[]>(`/api/v1/pengajuan${t === "SEMUA" ? "" : `?status=${t}`}`));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memuat.", "error");
    } finally {
      setMemuat(false);
    }
  }, [toast]);

  useEffect(() => {
    if (tab !== "DIAJUKAN" || daftar !== awal) void muat(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const setujui = async (p: Item) => {
    try {
      await api("/api/v1/pengajuan", { method: "PATCH", json: { id: p.id, keputusan: "SETUJUI", catatan: null } });
      toast(`${p.siswaNama}: ${p.jenis === "SAKIT" ? "sakit" : "izin"} diverifikasi.`, "ok");
      await muat(tab);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal.", "error");
    }
  };

  const idx = TAB.findIndex((t) => t.v === tab);
  return (
    <div className="bento">
      {bisaAjukan ? (
        <section className="card span-4 reveal" aria-labelledby="judul-ajukan">
          <div className="card-head">
            <div>
              <h2 id="judul-ajukan" className="card-title">Ajukan izin atau sakit</h2>
              <p className="card-sub">Pengajuan wali kelas langsung terverifikasi. Pengajuan sekretaris menunggu wali kelas.</p>
            </div>
          </div>
          <FormAjukan hariIni={hariIni} kelasSaya={kelasSaya} onSelesai={() => void muat(tab)} />
        </section>
      ) : null}
      <section className={`card ${bisaAjukan ? "span-8" : "span-12"} reveal`} aria-labelledby="judul-daftar">
        <div className="card-head" style={{ flexWrap: "wrap" }}>
          <h2 id="judul-daftar" className="card-title">Daftar pengajuan</h2>
          <div className="segmented seg-wrap" role="group" aria-label="Status pengajuan" style={{ ["--seg-i" as string]: idx, ["--seg-n" as string]: TAB.length }}>
            <span className="seg-thumb" aria-hidden="true" />
            {TAB.map((t) => (
              <button key={t.v} type="button" aria-pressed={tab === t.v} onClick={() => setTab(t.v)}>{t.l}</button>
            ))}
          </div>
        </div>
        <ul className="ajuan-list" aria-busy={memuat}>
          {daftar.map((p) => (
            <li key={p.id} className={`ajuan ajuan-${p.status.toLowerCase()}`}>
              <div className="ajuan-main">
                <div className="ajuan-top">
                  <span className={`st st-${p.jenis === "SAKIT" ? "SAKIT" : "IZIN"}`}>{p.jenis === "SAKIT" ? "Sakit" : "Izin"}</span>
                  <b>{p.siswaNama}</b>
                  <span className="ajuan-meta">{p.kelasNama} · NIS {p.siswaNis}</span>
                </div>
                <p className="ajuan-alasan">{p.alasan}</p>
                <p className="ajuan-meta">
                  Untuk {formatTanggalPanjang(p.tanggal)} · diajukan {p.diajukanOlehNama}
                  {p.status !== "DIAJUKAN" && p.diputuskanOlehNama ? ` · ${p.status === "DIVERIFIKASI" ? "diverifikasi" : "ditolak"} ${p.diputuskanOlehNama}` : ""}
                  {p.catatanPutusan && p.status === "DITOLAK" ? ` (“${p.catatanPutusan}”)` : ""}
                </p>
              </div>
              <div className="ajuan-aksi">
                {p.bisaDiputuskan ? (
                  <>
                    <button type="button" className="btn btn-success btn-sm" onClick={() => void setujui(p)}>Verifikasi</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTolak(p)}>Tolak</button>
                  </>
                ) : (
                  <span className="chip">{p.status === "DIAJUKAN" ? "Menunggu wali kelas" : p.status === "DIVERIFIKASI" ? "Diverifikasi" : "Ditolak"}</span>
                )}
              </div>
            </li>
          ))}
        </ul>
        {!daftar.length ? <p className="empty"><b>Tidak ada pengajuan</b>Belum ada pengajuan dengan status ini.</p> : null}
      </section>
      <TolakDialog
        buka={tolak !== null}
        judul={tolak ? `Tolak pengajuan ${tolak.siswaNama}` : ""}
        onTutup={() => setTolak(null)}
        onKirim={async (catatan) => {
          if (!tolak) return;
          await api("/api/v1/pengajuan", { method: "PATCH", json: { id: tolak.id, keputusan: "TOLAK", catatan } });
          toast(`Pengajuan ${tolak.siswaNama} ditolak.`, "ok");
          setTolak(null);
          await muat(tab);
        }}
      />
    </div>
  );
}

function FormAjukan({ hariIni, kelasSaya, onSelesai }: { hariIni: string; kelasSaya: string | null; onSelesai: () => void }) {
  const toast = useToast();
  const [siswa, setSiswa] = useState<SiswaSaran | null>(null);
  const [tanggal, setTanggal] = useState(hariIni);
  const [jenis, setJenis] = useState<"SAKIT" | "IZIN">("SAKIT");
  const [alasan, setAlasan] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [kunci, setKunci] = useState(0);
  return (
    <form
      className="dialog-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!siswa) return setGalat("Pilih siswa terlebih dahulu.");
        setSibuk(true);
        setGalat(null);
        try {
          const p = await api<{ status: string }>("/api/v1/pengajuan", { method: "POST", json: { siswaId: siswa.id, tanggal, jenis, alasan } });
          toast(p.status === "DIVERIFIKASI" ? "Tersimpan dan langsung terverifikasi." : "Terkirim, menunggu verifikasi wali kelas.", "ok");
          setAlasan("");
          setSiswa(null);
          setKunci((k) => k + 1);
          onSelesai();
        } catch (err) {
          setGalat(err instanceof Error ? err.message : "Gagal mengirim.");
        } finally {
          setSibuk(false);
        }
      }}
    >
      <CariSiswa key={kunci} onPilih={setSiswa} kelasId={kelasSaya} />
      <div className="grid-2">
        <label className="field">
          <span>Tanggal</span>
          <input type="date" className="input" value={tanggal} onChange={(e) => setTanggal(e.target.value)} required />
        </label>
        <label className="field">
          <span>Jenis</span>
          <select className="select" value={jenis} onChange={(e) => setJenis(e.target.value as "SAKIT" | "IZIN")}>
            <option value="SAKIT">Sakit</option>
            <option value="IZIN">Izin</option>
          </select>
        </label>
      </div>
      <label className="field">
        <span>Alasan (wajib)</span>
        <textarea className="textarea" value={alasan} onChange={(e) => setAlasan(e.target.value)} minLength={5} maxLength={500} required />
      </label>
      {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
      <button type="submit" className="btn btn-primary btn-block" disabled={sibuk}>{sibuk ? "Mengirim…" : "Kirim pengajuan"}</button>
    </form>
  );
}

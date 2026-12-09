"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { JENIS_NOTIFIKASI, LABEL_JENIS_NOTIFIKASI, type JenisNotifikasi, type PengaturanNotifikasi } from "@/domain/kontak";
import { jamWib } from "@/domain/waktu";
import { BellToggle } from "./bits/bell-toggle";
import { api, useToast } from "./ui";

type Status = {
  konfig: { aktif: boolean; wa: { penyedia: string; server: string } | null; email: { host: string; port: number; pengirim: string } | null };
  jenis: PengaturanNotifikasi;
  tujuhHari: { MENUNGGU: number; TERKIRIM: number; GAGAL: number };
  terbaru: { id: string; kanal: "WA" | "EMAIL"; tujuan: string; jenis: string; status: string; percobaan: number; galatTerakhir: string | null; dibuatPada: string }[];
};

const KET: Record<JenisNotifikasi, string> = {
  MASUK: "Setiap pindai masuk tepat waktu. Paling banyak pesan, biasanya tidak perlu.",
  TERLAMBAT: "Pindai masuk setelah batas jam masuk, dengan menit keterlambatan.",
  PULANG: "Setiap pindai pulang.",
  TANPA_KETERANGAN: "Saat guru piket memfinalisasi kelas dan siswa belum tercatat. Hanya untuk hari ini.",
};

export function PanelNotifikasi() {
  const toast = useToast();
  const [s, setS] = useState<Status | null>(null);
  const [uji, setUji] = useState<{ kanal: "WA" | "EMAIL"; tujuan: string }>({ kanal: "WA", tujuan: "" });
  const [sibuk, setSibuk] = useState(false);
  const muat = useCallback(async () => {
    try {
      setS(await api<Status>("/api/v1/notifikasi"));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memuat.", "error");
    }
  }, [toast]);
  useEffect(() => void muat(), [muat]);

  async function ubah(j: JenisNotifikasi, nilai: boolean) {
    if (!s) return;
    setS({ ...s, jenis: { ...s.jenis, [j]: nilai } });
    try {
      await api("/api/v1/notifikasi", { method: "PATCH", json: { [j]: nilai } });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal menyimpan.", "error");
      await muat();
    }
  }

  async function kirimUji(e: FormEvent) {
    e.preventDefault();
    setSibuk(true);
    try {
      const r = await api<{ tujuan: string }>("/api/v1/notifikasi", { method: "POST", json: uji });
      toast(`Pesan uji terkirim ke ${r.tujuan}.`, "ok");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Gagal mengirim.", "error");
    } finally {
      setSibuk(false);
    }
  }

  if (!s) return <section className="card"><div className="skeleton" style={{ height: 160 }} /></section>;
  const k = s.konfig;
  return (
    <div className="notif">
      <section className={`card notif-status ${k.aktif ? "is-aktif" : ""}`} aria-labelledby="notif-judul">
        <div>
          <h2 id="notif-judul" className="card-title">{k.aktif ? "Notifikasi orang tua aktif" : "Notifikasi orang tua nonaktif"}</h2>
          <p className="card-sub">
            {k.aktif
              ? "Pesan diantrekan saat kejadian terjadi lalu dikirim tugas terjadwal tiap menit (npm run tugas:kirim-notifikasi)."
              : "Belum ada pesan yang diantrekan. Aktifkan dengan NOTIF_AKTIF=1 di server setelah penyedia diatur. Kontak orang tua tetap bisa dikumpulkan sekarang."}
          </p>
        </div>
        <dl className="notif-jalur">
          <div><dt>WhatsApp</dt><dd>{k.wa ? `${k.wa.penyedia === "fonnte" ? "Fonnte" : "Wablas"} · ${k.wa.server}` : "Belum diatur"}</dd></div>
          <div><dt>Email</dt><dd>{k.email ? `${k.email.host}:${k.email.port}` : "Belum diatur"}</dd></div>
          <div><dt>7 hari terakhir</dt><dd>{s.tujuhHari.TERKIRIM} terkirim · {s.tujuhHari.MENUNGGU} antre · {s.tujuhHari.GAGAL} gagal</dd></div>
        </dl>
      </section>

      <section className="card" aria-labelledby="notif-jenis">
        <h2 id="notif-jenis" className="card-title">Kejadian yang dikabarkan</h2>
        <ul className="notif-jenis">
          {JENIS_NOTIFIKASI.map((j) => (
            <li key={j}>
              <div className="saklar">
                <BellToggle checked={s.jenis[j]} onChange={(v) => void ubah(j, v)} label={`Kabari orang tua: ${LABEL_JENIS_NOTIFIKASI[j]}`} />
                <span className="saklar-teks"><b>{LABEL_JENIS_NOTIFIKASI[j]}</b><small>{s.jenis[j] ? "Aktif. " : "Mati. "}{KET[j]}</small></span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-labelledby="notif-uji">
        <h2 id="notif-uji" className="card-title">Kirim pesan uji</h2>
        <p className="card-sub">Langsung ke nomor atau email yang Anda ketik, tidak lewat antrean.</p>
        <form className="toolbar notif-uji" onSubmit={kirimUji}>
          <label className="field" style={{ flex: "0 0 140px" }}>
            <span>Lewat</span>
            <select className="select" value={uji.kanal} onChange={(e) => setUji({ ...uji, kanal: e.target.value as "WA" | "EMAIL" })}>
              <option value="WA">WhatsApp</option>
              <option value="EMAIL">Email</option>
            </select>
          </label>
          <label className="field">
            <span>{uji.kanal === "WA" ? "Nomor WhatsApp" : "Alamat email"}</span>
            <input className="input" value={uji.tujuan} inputMode={uji.kanal === "WA" ? "tel" : "email"} onChange={(e) => setUji({ ...uji, tujuan: e.target.value })} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={sibuk || uji.tujuan.trim().length < 5 || (uji.kanal === "WA" ? !k.wa : !k.email)}>Kirim uji</button>
        </form>
      </section>

      <section className="card" aria-labelledby="notif-log">
        <h2 id="notif-log" className="card-title">Pesan terbaru</h2>
        {s.terbaru.length ? (
          <div className="table-wrap">
            <table className="table table-plain">
              <thead><tr><th>Waktu</th><th>Kejadian</th><th>Tujuan</th><th>Status</th></tr></thead>
              <tbody>
                {s.terbaru.map((n) => (
                  <tr key={n.id}>
                    <td className="tabular">{jamWib(n.dibuatPada)}</td>
                    <td>{LABEL_JENIS_NOTIFIKASI[n.jenis as JenisNotifikasi] ?? n.jenis}</td>
                    <td className="tabular">{n.kanal === "WA" ? "WA" : "Email"} {n.tujuan}</td>
                    <td>{n.status === "TERKIRIM" ? "Terkirim" : n.status === "GAGAL" ? `Gagal: ${n.galatTerakhir ?? "-"}` : `Antre${n.percobaan ? ` (coba ke-${n.percobaan + 1})` : ""}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="empty"><b>Belum ada pesan</b></p>}
      </section>
    </div>
  );
}

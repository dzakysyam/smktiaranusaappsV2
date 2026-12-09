"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { HUBUNGAN, LABEL_HUBUNGAN, type Hubungan } from "@/domain/kontak";
import { formatTanggalPanjang, waktuSekolah } from "@/domain/waktu";
import type { KontakOrangTua } from "@/lib/store/types";
import { IkonPesan, IkonTautan } from "./ikon";
import { HoldButton } from "./bits/hold-button";
import { api, Dialog, useToast } from "./ui";

type Data = {
  siswaId: string;
  kontak: KontakOrangTua[];
  tautanAktif: { id: string; kedaluwarsaPada: string; jumlahPakai: number; maksPakai: number }[];
  notifikasi: { aktif: boolean; wa: { penyedia: string } | null; email: { host: string } | null };
  maksKontak: number;
};

type Form = { id: string | null; nama: string; hubungan: Hubungan; noWa: string; email: string; kirimWa: boolean; kirimEmail: boolean; persetujuan: boolean };
const KOSONG: Form = { id: null, nama: "", hubungan: "IBU", noWa: "", email: "", kirimWa: true, kirimEmail: false, persetujuan: false };

const tampilNo = (no: string) => (no.startsWith("62") ? `0${no.slice(2)}` : no).replace(/(\d{4})(?=\d)/g, "$1 ");
const tanggal = (iso: string) => formatTanggalPanjang(waktuSekolah(new Date(iso)).tanggal);

/** Kartu kontak orang tua di halaman siswa (admin dan wali kelas saja). */
export function KontakOrtu({ siswaId, namaSiswa }: { siswaId: string; namaSiswa: string }) {
  const toast = useToast();
  const [d, setD] = useState<Data | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [tautan, setTautan] = useState<{ url: string; kedaluwarsaPada: string; svg: string | null } | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    try {
      setD(await api<Data>(`/api/v1/kontak?siswaId=${encodeURIComponent(siswaId)}`));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal memuat kontak.", "error");
    }
  }, [siswaId, toast]);
  useEffect(() => void muat(), [muat]);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSibuk(true);
    try {
      await api("/api/v1/kontak", { method: "POST", json: { ...form, siswaId, noWa: form.noWa || null, email: form.email || null } });
      toast("Kontak disimpan.", "ok");
      setForm(null);
      await muat();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSibuk(false);
    }
  }

  async function hapus(k: KontakOrangTua) {
    try {
      await api(`/api/v1/kontak?id=${k.id}`, { method: "DELETE" });
      toast("Kontak dihapus.", "ok");
      await muat();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    }
  }

  async function buatTautan() {
    setSibuk(true);
    try {
      const t = await api<{ url: string; kedaluwarsaPada: string }>("/api/v1/kontak/tautan", { method: "POST", json: { siswaId } });
      let svg: string | null = null;
      try {
        const QR = (await import("qrcode")).default;
        svg = await QR.toString(t.url, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#0f2547", light: "#ffffff" } });
      } catch {
        svg = null;
      }
      setTautan({ ...t, svg });
      await muat();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Gagal membuat tautan.", "error");
    } finally {
      setSibuk(false);
    }
  }

  async function cabut() {
    try {
      await api(`/api/v1/kontak/tautan?siswaId=${siswaId}`, { method: "DELETE" });
      toast("Tautan ditarik. Tautan itu tidak bisa dipakai lagi.", "ok");
      setTautan(null);
      await muat();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Gagal menarik tautan.", "error");
    }
  }

  async function salin() {
    if (!tautan) return;
    try {
      await navigator.clipboard.writeText(tautan.url);
      toast("Tautan disalin.", "ok");
    } catch {
      toast("Tidak bisa menyalin otomatis. Tekan lama tautan lalu salin.", "error");
    }
  }

  if (!d) return <section className="card reveal"><div className="skeleton" style={{ height: 120 }} /></section>;
  const penuh = d.kontak.length >= d.maksKontak;
  const pesanWa = tautan
    ? `Assalamualaikum, Bapak/Ibu. Untuk menerima kabar kehadiran ${namaSiswa} dari SMK Tiara Nusa One, mohon isi nomor WhatsApp lewat tautan ini: ${tautan.url}\nTautan berlaku sampai ${tanggal(tautan.kedaluwarsaPada)}. Mohon tidak diteruskan ke orang lain.`
    : "";

  return (
    <section className="card reveal kontak" aria-labelledby="judul-kontak">
      <div className="card-head">
        <div>
          <h2 id="judul-kontak" className="card-title">Kontak orang tua</h2>
          <p className="card-sub">Untuk kabar kehadiran lewat WhatsApp atau email. Hanya admin dan wali kelas yang bisa melihat.</p>
        </div>
        <div className="kontak-aksi">
          <button type="button" className="btn btn-secondary btn-sm" onClick={buatTautan} disabled={sibuk}><IkonTautan size={16} /> Tautan untuk orang tua</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setForm({ ...KOSONG })} disabled={penuh}>Tambah</button>
        </div>
      </div>

      {!d.notifikasi.aktif ? (
        <p className="alert alert-info kontak-info">Pengiriman pesan belum diaktifkan sekolah. Kontak tetap disimpan dan dipakai setelah layanan aktif.</p>
      ) : null}

      {d.kontak.length ? (
        <ul className="kontak-list">
          {d.kontak.map((k) => (
            <li key={k.id}>
              <div className="kontak-siapa">
                <b>{k.nama}</b>
                <span className="hint">{LABEL_HUBUNGAN[k.hubungan]} · {k.sumber === "ORANG_TUA" ? "diisi orang tua" : "diisi petugas"}</span>
              </div>
              <div className="kontak-jalur">
                {k.noWa ? <span className={`chip ${k.kirimWa ? "" : "is-mati"}`}><IkonPesan size={14} /> {tampilNo(k.noWa)}{k.kirimWa ? "" : " (tidak dikirimi)"}</span> : null}
                {k.email ? <span className={`chip ${k.kirimEmail ? "" : "is-mati"}`}>{k.email}{k.kirimEmail ? "" : " (tidak dikirimi)"}</span> : null}
                {k.persetujuanPada ? null : <span className="chip chip-warn">Belum ada persetujuan, tidak dikirimi</span>}
              </div>
              <div className="kontak-tombol">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm({ id: k.id, nama: k.nama, hubungan: k.hubungan, noWa: k.noWa ? `0${k.noWa.slice(2)}` : "", email: k.email ?? "", kirimWa: k.kirimWa, kirimEmail: k.kirimEmail, persetujuan: Boolean(k.persetujuanPada) })}>Ubah</button>
                <HoldButton keterangan={`Tahan 2 detik untuk menghapus kontak ${k.nama}`} onConfirm={() => hapus(k)}>Tahan untuk hapus</HoldButton>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty"><b>Belum ada kontak</b>Kirim tautan ke orang tua supaya mereka mengisi nomornya sendiri, atau tambahkan manual.</p>
      )}

      {d.tautanAktif.length && !tautan ? (
        <p className="hint kontak-tautan-aktif">
          Ada tautan aktif sampai {tanggal(d.tautanAktif[0]!.kedaluwarsaPada)} (dipakai {d.tautanAktif[0]!.jumlahPakai}/{d.tautanAktif[0]!.maksPakai}).{" "}
          <button type="button" className="link-btn" onClick={cabut}>Tarik tautan</button>
        </p>
      ) : null}

      <Dialog buka={tautan !== null} onTutup={() => setTautan(null)} judul="Tautan untuk orang tua" lebar={460}>
        {tautan ? (
          <div className="kontak-tautan">
            <p className="hint">Kirim ke orang tua {namaSiswa}. Berlaku sampai {tanggal(tautan.kedaluwarsaPada)}, maksimal 3 kali pakai. Tautan sebelumnya otomatis tidak berlaku. Tautan ini hanya ditampilkan sekali.</p>
            {tautan.svg ? <div className="kontak-qr" aria-label="Kode QR tautan" dangerouslySetInnerHTML={{ __html: tautan.svg }} /> : null}
            <input className="input" readOnly value={tautan.url} onFocus={(e) => e.currentTarget.select()} aria-label="Tautan" />
            <div className="kontak-tautan-aksi">
              <button type="button" className="btn btn-secondary" onClick={salin}>Salin tautan</button>
              <a className="btn btn-success" href={`https://wa.me/?text=${encodeURIComponent(pesanWa)}`} target="_blank" rel="noopener noreferrer">Kirim lewat WhatsApp</a>
            </div>
            <button type="button" className="link-btn" onClick={cabut}>Tarik tautan ini</button>
          </div>
        ) : null}
      </Dialog>

      <Dialog buka={form !== null} onTutup={() => setForm(null)} judul={form?.id ? "Ubah kontak" : "Tambah kontak"} lebar={460}>
        {form ? (
          <form className="kontak-form" onSubmit={simpan}>
            <label className="field"><span>Nama</span><input className="input" required maxLength={80} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} /></label>
            <label className="field">
              <span>Hubungan</span>
              <select className="select" value={form.hubungan} onChange={(e) => setForm({ ...form, hubungan: e.target.value as Hubungan })}>
                {HUBUNGAN.map((h) => <option key={h} value={h}>{LABEL_HUBUNGAN[h]}</option>)}
              </select>
            </label>
            <label className="field"><span>Nomor WhatsApp</span><input className="input" type="tel" inputMode="tel" placeholder="0812 3456 7890" maxLength={24} value={form.noWa} onChange={(e) => setForm({ ...form, noWa: e.target.value })} /></label>
            <label className="field"><span>Email</span><input className="input" type="email" maxLength={160} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <div className="kontak-cek">
              <label className="cek"><input type="checkbox" checked={form.kirimWa} onChange={(e) => setForm({ ...form, kirimWa: e.target.checked })} /> Kirim lewat WhatsApp</label>
              <label className="cek"><input type="checkbox" checked={form.kirimEmail} onChange={(e) => setForm({ ...form, kirimEmail: e.target.checked })} /> Kirim lewat email</label>
              <label className="cek"><input type="checkbox" checked={form.persetujuan} onChange={(e) => setForm({ ...form, persetujuan: e.target.checked })} /> Orang tua sudah setuju menerima pesan kehadiran</label>
            </div>
            <div className="dialog-foot">
              <button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={sibuk}>Simpan</button>
            </div>
          </form>
        ) : null}
      </Dialog>
    </section>
  );
}

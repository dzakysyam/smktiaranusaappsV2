"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { HUBUNGAN, LABEL_HUBUNGAN, type Hubungan } from "@/domain/kontak";
import { formatTanggalPanjang, waktuSekolah } from "@/domain/waktu";

type Info = { namaSiswa: string; kelas: string | null; kedaluwarsaPada: string; sisaPakai: number };
type Hasil = { noWa: string | null; email: string | null; kirimWa: boolean; kirimEmail: boolean };

async function kirim<T>(body: unknown): Promise<T> {
  const r = await fetch("/api/v1/ortu", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
  const j = (await r.json().catch(() => ({}))) as { data?: T; error?: string };
  if (!r.ok) throw new Error(j.error ?? "Terjadi galat. Coba lagi.");
  return j.data as T;
}

/**
 * Formulir publik untuk orang tua. Kode tautan dibaca dari bagian # alamat (tidak dikirim ke server saat halaman dibuka)
 * lalu dihapus dari bilah alamat supaya tidak tersimpan di riwayat bila ponsel dipinjam orang lain.
 */
export function FormOrtu() {
  const [kode, setKode] = useState<string | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [kirimKah, setKirimKah] = useState(false);
  const [f, setF] = useState({ nama: "", hubungan: "IBU" as Hubungan, noWa: "", email: "", kirimWa: true, kirimEmail: false, setuju: false });

  useEffect(() => {
    const m = /(?:^|[#&])k=([A-Za-z0-9_-]{20,40})/.exec(window.location.hash);
    if (!m) {
      setGalat("Tautan tidak lengkap. Buka lagi tautan dari wali kelas, atau minta tautan baru.");
      return;
    }
    const k = m[1]!;
    setKode(k);
    window.history.replaceState(null, "", window.location.pathname);
    kirim<Info>({ aksi: "info", kode: k }).then(setInfo, (e: Error) => setGalat(e.message));
  }, []);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (!kode) return;
    setKirimKah(true);
    setGalat(null);
    try {
      setHasil(await kirim<Hasil>({ aksi: "simpan", kode, ...f, noWa: f.noWa || null, email: f.email || null }));
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setKirimKah(false);
    }
  }

  const idx = HUBUNGAN.indexOf(f.hubungan);
  return (
    <main className="login-shell ortu-shell">
      <section className="login-card ortu-card" aria-labelledby="judul-ortu">
        <div className="login-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-tiara-nusa.jpg" alt="Logo SMK Tiara Nusa One" width={48} height={48} className="login-logo" />
          <div>
            <p className="login-eyebrow">SMK Tiara Nusa One</p>
            <p className="login-system">PRESTA · Kabar kehadiran untuk orang tua</p>
          </div>
        </div>

        {hasil ? (
          <div className="ortu-selesai" role="status">
            <h1 id="judul-ortu">Terima kasih, data tersimpan</h1>
            <p>
              Kabar kehadiran {info?.namaSiswa ?? "anak Anda"} akan dikirim ke{" "}
              {[hasil.kirimWa && hasil.noWa ? `WhatsApp ${hasil.noWa}` : null, hasil.kirimEmail && hasil.email ? `email ${hasil.email}` : null].filter(Boolean).join(" dan ")}.
            </p>
            <p className="login-note">Pesan dikirim setelah sekolah mengaktifkan layanan ini. Untuk mengubah atau menghapus nomor, hubungi wali kelas. Halaman ini sudah boleh ditutup.</p>
          </div>
        ) : (
          <>
            <header className="login-head">
              <h1 id="judul-ortu">Daftarkan nomor WhatsApp orang tua</h1>
              {info ? (
                <p className="ortu-untuk">
                  Untuk <b>{info.namaSiswa}</b>{info.kelas ? <> · {info.kelas}</> : null}
                </p>
              ) : null}
              <p>Sekolah mengirim kabar kehadiran anak, misalnya bila tiba terlambat atau tidak hadir tanpa keterangan.</p>
            </header>

            {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}

            {info ? (
              <form className="ortu-form" onSubmit={simpan} noValidate>
                <label className="field">
                  <span>Nama Anda</span>
                  <input className="input" required autoComplete="name" maxLength={80} value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} />
                </label>
                <div className="field">
                  <span id="lbl-hubungan">Hubungan dengan siswa</span>
                  <div className="segmented ortu-seg" role="radiogroup" aria-labelledby="lbl-hubungan" style={{ ["--seg-i" as string]: idx, ["--seg-n" as string]: 3 }}>
                    <span className="seg-thumb" aria-hidden="true" />
                    {HUBUNGAN.map((h) => (
                      <button key={h} type="button" role="radio" aria-checked={f.hubungan === h} aria-pressed={f.hubungan === h} onClick={() => setF({ ...f, hubungan: h })}>
                        {LABEL_HUBUNGAN[h]}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="field">
                  <span>Nomor WhatsApp</span>
                  <input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" maxLength={24} value={f.noWa} onChange={(e) => setF({ ...f, noWa: e.target.value })} />
                </label>
                <label className="field">
                  <span>Email <small className="hint">(boleh dikosongkan)</small></span>
                  <input className="input" type="email" inputMode="email" autoComplete="email" maxLength={160} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value, kirimEmail: e.target.value ? f.kirimEmail || !f.noWa : false })} />
                </label>
                <fieldset className="ortu-kanal">
                  <legend>Kirim kabar lewat</legend>
                  <label className="cek"><input type="checkbox" checked={f.kirimWa} disabled={!f.noWa} onChange={(e) => setF({ ...f, kirimWa: e.target.checked })} /> WhatsApp</label>
                  <label className="cek"><input type="checkbox" checked={f.kirimEmail} disabled={!f.email} onChange={(e) => setF({ ...f, kirimEmail: e.target.checked })} /> Email</label>
                </fieldset>
                <label className="cek ortu-setuju">
                  <input type="checkbox" checked={f.setuju} onChange={(e) => setF({ ...f, setuju: e.target.checked })} />
                  <span>Saya orang tua atau wali siswa di atas dan setuju menerima pesan kehadiran dari SMK Tiara Nusa One. Nomor dan email hanya dipakai untuk kabar kehadiran dan bisa dihapus kapan saja lewat wali kelas.</span>
                </label>
                <button type="submit" className="login-submit ortu-submit" disabled={kirimKah || !f.setuju || f.nama.trim().length < 2 || (!f.noWa && !f.email)} aria-busy={kirimKah}>
                  <span>{kirimKah ? "Menyimpan..." : "Simpan"}</span>
                </button>
                <p className="login-meta">Tautan ini berlaku sampai {formatTanggalPanjang(waktuSekolah(new Date(info.kedaluwarsaPada)).tanggal)} dan bisa dipakai {info.sisaPakai} kali lagi.</p>
              </form>
            ) : !galat ? (
              <div className="skeleton" style={{ height: 220, borderRadius: 12 }} aria-label="Memuat" />
            ) : null}
          </>
        )}
      </section>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HasilPindai } from "@/lib/layanan";
import type { Sesi } from "@/domain/presensi";
import { useJamWib } from "./use-jam";
import {
  IkonCentang,
  IkonGantiKamera,
  IkonJam,
  IkonKamera,
  IkonKembali,
  IkonKetik,
  IkonPeringatan,
  IkonPengajuan,
  IkonSenter,
  IkonSenyap,
  IkonSilang,
  IkonSuara,
} from "./ikon";
import { api, CariSiswa, Dialog, useToast, type SiswaSaran } from "./ui";

type Kamera = "siap" | "meminta" | "aktif" | "ditolak" | "tidak-ada" | "galat";
type Entri = { id: number; hasil: HasilPindai | { ok: false; kode: "KONEKSI"; pesan: string; siswa: null }; pada: number };

/** Antarmuka minimal qr-scanner (nimiq, MIT). Dimuat dinamis hanya di halaman ini. */
type QrScannerInstans = {
  start(): Promise<void>;
  stop(): void;
  destroy(): void;
  hasFlash(): Promise<boolean>;
  toggleFlash(): Promise<void>;
  isFlashOn(): boolean;
  setCamera(id: string): Promise<void>;
};

function nada(jenis: "ok" | "warn" | "err" | "info", aktif: boolean) {
  try {
    navigator.vibrate?.(jenis === "ok" ? 60 : jenis === "warn" ? [70, 50, 70] : jenis === "err" ? [220] : 30);
  } catch {
    /* getar tidak didukung */
  }
  if (!aktif) return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = (nada as unknown as { ctx?: AudioContext }).ctx ?? new Ctx();
    (nada as unknown as { ctx?: AudioContext }).ctx = ctx;
    const nadaNada = jenis === "ok" ? [880, 1320] : jenis === "warn" ? [660, 520] : jenis === "err" ? [240, 180] : [700];
    nadaNada.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.11;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.11);
    });
  } catch {
    /* audio tidak tersedia */
  }
}

function sesiAwal(jam: string, pulangMulai: string | null): Sesi {
  if (!pulangMulai) return "MASUK";
  return jam.slice(0, 5) >= pulangMulai ? "PULANG" : "MASUK";
}

export function Pemindai({ jamServer, pulangMulai, hariEfektif, keterangan }: { jamServer: string; pulangMulai: string | null; hariEfektif: boolean; keterangan: string }) {
  const toast = useToast();
  const jam = useJamWib(jamServer);
  const [sesi, setSesi] = useState<Sesi>(() => sesiAwal(jamServer, pulangMulai));
  const [kamera, setKamera] = useState<Kamera>("siap");
  const [mode, setMode] = useState<"kamera" | "ketik">("kamera");
  const [suara, setSuara] = useState(true);
  const [senter, setSenter] = useState<{ ada: boolean; nyala: boolean }>({ ada: false, nyala: false });
  const [riwayat, setRiwayat] = useState<Entri[]>([]);
  const [tampil, setTampil] = useState<Entri | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [manual, setManual] = useState(false);
  const [online, setOnline] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScannerInstans | null>(null);
  const kameraListRef = useRef<{ id: string; label: string }[]>([]);
  const kameraIdx = useRef(0);
  const terakhir = useRef<{ teks: string; t: number }>({ teks: "", t: 0 });
  const sesiRef = useRef(sesi);
  const suaraRef = useRef(suara);
  const ketikRef = useRef<HTMLInputElement>(null);
  const sembunyikan = useRef(0);
  sesiRef.current = sesi;
  suaraRef.current = suara;

  const tampilkan = useCallback((e: Entri) => {
    setTampil(e);
    window.clearTimeout(sembunyikan.current);
    sembunyikan.current = window.setTimeout(() => setTampil((x) => (x?.id === e.id ? null : x)), 3200);
  }, []);

  const kirim = useCallback(
    async (teks: string) => {
      const isi = teks.trim();
      if (!isi) return;
      const now = Date.now();
      // QR yang sama dalam 2,5 detik dianggap satu pindaian (kamera membaca berulang kali).
      if (terakhir.current.teks === isi && now - terakhir.current.t < 2500) return;
      terakhir.current = { teks: isi, t: now };
      setMengirim(true);
      try {
        const hasil = await api<HasilPindai>("/api/v1/pindai", { method: "POST", json: { isi, sesi: sesiRef.current } });
        const e: Entri = { id: now, hasil, pada: now };
        setRiwayat((r) => [e, ...r].slice(0, 30));
        tampilkan(e);
        nada(hasil.ok ? (hasil.jenis === "SUDAH_TERCATAT" ? "info" : hasil.terlambat ? "warn" : "ok") : "err", suaraRef.current);
      } catch (err) {
        const pesan = !navigator.onLine
          ? "Perangkat offline. Pindaian ini TIDAK tersimpan, ulangi setelah tersambung."
          : err instanceof Error
            ? `${err.message} Pindaian belum tersimpan.`
            : "Gagal menghubungi server. Pindaian belum tersimpan.";
        const e: Entri = { id: now, hasil: { ok: false, kode: "KONEKSI", pesan, siswa: null }, pada: now };
        setRiwayat((r) => [e, ...r].slice(0, 30));
        tampilkan(e);
        nada("err", suaraRef.current);
        terakhir.current = { teks: "", t: 0 };
      } finally {
        setMengirim(false);
      }
    },
    [tampilkan],
  );

  const hentikan = useCallback(() => {
    scannerRef.current?.stop();
    scannerRef.current?.destroy();
    scannerRef.current = null;
  }, []);

  const mulai = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    if (!window.isSecureContext) {
      setKamera("galat");
      toast("Kamera butuh HTTPS. Buka Presta lewat alamat https.", "error");
      return;
    }
    setKamera("meminta");
    try {
      const mod = await import("qr-scanner");
      const QrScanner = mod.default as unknown as {
        new (v: HTMLVideoElement, cb: (r: { data: string }) => void, o: Record<string, unknown>): QrScannerInstans;
        hasCamera(): Promise<boolean>;
        listCameras(label?: boolean): Promise<{ id: string; label: string }[]>;
      };
      if (!(await QrScanner.hasCamera())) {
        setKamera("tidak-ada");
        setMode("ketik");
        return;
      }
      hentikan();
      const s = new QrScanner(video, (r) => void kirim(r.data), {
        returnDetailedScanResult: true,
        preferredCamera: "environment",
        maxScansPerSecond: 8,
        highlightScanRegion: false,
        highlightCodeOutline: false,
      });
      scannerRef.current = s;
      await s.start();
      setKamera("aktif");
      setSenter({ ada: await s.hasFlash().catch(() => false), nyala: false });
      kameraListRef.current = await QrScanner.listCameras(true).catch(() => []);
    } catch (e) {
      const nama = (e as { name?: string })?.name ?? String(e);
      setKamera(/NotAllowed|Permission|denied/i.test(nama) ? "ditolak" : "galat");
    }
  }, [hentikan, kirim, toast]);

  useEffect(() => {
    if (mode === "kamera") void mulai();
    else {
      hentikan();
      setKamera("siap");
      window.setTimeout(() => ketikRef.current?.focus(), 50);
    }
    return () => hentikan();
  }, [mode, mulai, hentikan]);

  // Layar tetap menyala selama memindai.
  useEffect(() => {
    let kunci: { release(): Promise<void> } | null = null;
    const minta = async () => {
      try {
        kunci = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen") ?? null;
      } catch {
        kunci = null;
      }
    };
    void minta();
    const v = () => document.visibilityState === "visible" && void minta();
    document.addEventListener("visibilitychange", v);
    const on = () => setOnline(navigator.onLine);
    on();
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      document.removeEventListener("visibilitychange", v);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
      void kunci?.release().catch(() => undefined);
    };
  }, []);

  const gantiKamera = async () => {
    const daftar = kameraListRef.current;
    if (!scannerRef.current || daftar.length < 2) {
      toast("Hanya ada satu kamera di perangkat ini.");
      return;
    }
    kameraIdx.current = (kameraIdx.current + 1) % daftar.length;
    await scannerRef.current.setCamera(daftar[kameraIdx.current]!.id).catch(() => undefined);
    setSenter({ ada: await scannerRef.current.hasFlash().catch(() => false), nyala: false });
  };

  const hitung = riwayat.reduce(
    (a, e) => {
      if (e.hasil.ok && e.hasil.jenis === "TERCATAT") {
        a.tercatat += 1;
        if (e.hasil.terlambat) a.terlambat += 1;
      } else if (!e.hasil.ok) a.ditolak += 1;
      return a;
    },
    { tercatat: 0, terlambat: 0, ditolak: 0 },
  );

  return (
    <div className={`scan scan-${sesi.toLowerCase()}`}>
      <video ref={videoRef} className="scan-video" muted playsInline aria-hidden="true" />
      <div className="scan-tint" aria-hidden="true" />

      <header className="scan-top glass">
        <Link href="/dasbor" className="scan-icon-btn" aria-label="Kembali ke dasbor">
          <IkonKembali size={22} />
        </Link>
        <div className="scan-title">
          <strong>Pindai QR</strong>
          <span className="tabular">
            <IkonJam size={13} /> {jam} WIB {online ? "" : "· offline"}
          </span>
        </div>
        <div className="segmented scan-seg" role="group" aria-label="Sesi presensi" style={{ ["--seg-i" as string]: sesi === "MASUK" ? 0 : 1, ["--seg-n" as string]: 2 }}>
          <span className="seg-thumb" aria-hidden="true" />
          <button type="button" aria-pressed={sesi === "MASUK"} onClick={() => setSesi("MASUK")}>
            Masuk
          </button>
          <button type="button" aria-pressed={sesi === "PULANG"} onClick={() => setSesi("PULANG")}>
            Pulang
          </button>
        </div>
      </header>

      {!hariEfektif ? (
        <div className="scan-banner glass" role="status">
          <IkonPeringatan size={18} /> {keterangan} Pindaian akan ditolak.
        </div>
      ) : null}

      <main className="scan-stage">
        {mode === "kamera" ? (
          <div className={`finder${kamera === "aktif" ? " is-live" : ""}${mengirim ? " is-busy" : ""}`} aria-hidden={kamera !== "aktif"}>
            <span className="c tl" /><span className="c tr" /><span className="c bl" /><span className="c br" />
            {kamera === "aktif" ? <span className="laser" /> : null}
            {kamera !== "aktif" ? (
              <div className="finder-msg glass">
                {kamera === "meminta" || kamera === "siap" ? (
                  <>
                    <IkonKamera size={30} />
                    <p>Mengaktifkan kamera… Izinkan akses kamera bila diminta.</p>
                  </>
                ) : (
                  <>
                    <IkonPeringatan size={30} />
                    <p>
                      {kamera === "ditolak"
                        ? "Akses kamera ditolak. Izinkan kamera di pengaturan browser, atau pakai pemindai USB/ketik."
                        : kamera === "tidak-ada"
                          ? "Perangkat ini tidak punya kamera. Pakai pemindai USB atau ketik kode."
                          : "Kamera tidak bisa dibuka. Pastikan Presta dibuka lewat https, lalu coba lagi."}
                    </p>
                    <div className="finder-actions">
                      <button type="button" className="btn btn-sm scan-light" onClick={() => void mulai()}>Coba lagi</button>
                      <button type="button" className="btn btn-sm scan-ghost" onClick={() => setMode("ketik")}>Pakai pemindai USB</button>
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </div>
        ) : (
          <form
            className="ketik glass"
            onSubmit={(e) => {
              e.preventDefault();
              const el = ketikRef.current;
              if (el?.value) {
                terakhir.current = { teks: "", t: 0 };
                void kirim(el.value);
                el.value = "";
              }
            }}
          >
            <IkonKetik size={30} />
            <label htmlFor="isi-qr">Arahkan pemindai USB/Bluetooth ke kartu, atau ketik kode QR lalu Enter</label>
            <input ref={ketikRef} id="isi-qr" className="input" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="TNP1-…" inputMode="text" />
            <button type="submit" className="btn btn-primary btn-block" disabled={mengirim}>
              Catat
            </button>
          </form>
        )}

        <div className="scan-hint">
          {sesi === "MASUK" ? "Sesi MASUK: arahkan kartu QR siswa ke dalam bingkai" : "Sesi PULANG: waktu pulang dicatat terpisah dari waktu masuk"}
        </div>
      </main>

      {tampil ? <KartuHasil entri={tampil} onTutup={() => setTampil(null)} /> : null}

      <section className="scan-sheet glass" aria-label="Kontrol pemindai">
        <div className="scan-tally" aria-live="polite">
          <span><b className="tabular">{hitung.tercatat}</b> tercatat</span>
          <span><b className="tabular">{hitung.terlambat}</b> terlambat</span>
          <span><b className="tabular">{hitung.ditolak}</b> ditolak</span>
        </div>
        <div className="scan-tools">
          <button type="button" className="tool" onClick={() => setMode((m) => (m === "kamera" ? "ketik" : "kamera"))} aria-pressed={mode === "ketik"}>
            {mode === "kamera" ? <IkonKetik size={20} /> : <IkonKamera size={20} />}
            <span>{mode === "kamera" ? "USB/ketik" : "Kamera"}</span>
          </button>
          <button type="button" className="tool" onClick={() => void gantiKamera()} disabled={mode !== "kamera" || kamera !== "aktif"}>
            <IkonGantiKamera size={20} />
            <span>Ganti kamera</span>
          </button>
          <button
            type="button"
            className="tool"
            aria-pressed={senter.nyala}
            disabled={!senter.ada || kamera !== "aktif"}
            onClick={async () => {
              await scannerRef.current?.toggleFlash().catch(() => undefined);
              setSenter((s) => ({ ...s, nyala: scannerRef.current?.isFlashOn() ?? !s.nyala }));
            }}
          >
            <IkonSenter size={20} />
            <span>Senter</span>
          </button>
          <button type="button" className="tool" aria-pressed={!suara} onClick={() => setSuara((s) => !s)}>
            {suara ? <IkonSuara size={20} /> : <IkonSenyap size={20} />}
            <span>{suara ? "Bunyi" : "Senyap"}</span>
          </button>
          <button type="button" className="tool tool-accent" onClick={() => setManual(true)}>
            <IkonPengajuan size={20} />
            <span>Catat manual</span>
          </button>
        </div>
        {riwayat.length ? (
          <ol className="scan-log">
            {riwayat.slice(0, 6).map((e) => (
              <li key={e.id} className={`log-${warnaEntri(e)}`}>
                <span className="log-dot" />
                <span className="log-name">{e.hasil.siswa?.nama ?? (e.hasil.ok ? "" : "Tidak tersimpan")}</span>
                <span className="log-msg">{e.hasil.ok ? `${e.hasil.jam} · ${e.hasil.pesan}` : e.hasil.pesan}</span>
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      <ManualDialog buka={manual} sesi={sesi} onTutup={() => setManual(false)} />
    </div>
  );
}

function warnaEntri(e: Entri): "ok" | "warn" | "info" | "err" {
  if (!e.hasil.ok) return "err";
  if (e.hasil.jenis === "SUDAH_TERCATAT") return "info";
  return e.hasil.terlambat ? "warn" : "ok";
}

function KartuHasil({ entri, onTutup }: { entri: Entri; onTutup: () => void }) {
  const h = entri.hasil;
  const w = warnaEntri(entri);
  const judul = h.ok
    ? h.jenis === "SUDAH_TERCATAT"
      ? "Sudah tercatat"
      : h.sesi === "MASUK"
        ? h.terlambat
          ? "Hadir · Terlambat"
          : "Hadir"
        : "Pulang tercatat"
    : h.kode === "KONEKSI"
      ? "Belum tersimpan"
      : "Ditolak";
  return (
    <div className={`hasil hasil-${w}`} role="alert" key={entri.id}>
      <span className="hasil-ic">{w === "err" ? <IkonSilang size={30} /> : w === "warn" ? <IkonJam size={30} /> : <IkonCentang size={30} />}</span>
      <div className="hasil-teks">
        <span className="hasil-judul">{judul}</span>
        {h.siswa ? (
          <strong className="hasil-nama">{h.siswa.nama}</strong>
        ) : null}
        <span className="hasil-sub">
          {h.siswa ? `${h.siswa.kelas ?? "-"} · NIS ${h.siswa.nis}` : null}
        </span>
        <span className="hasil-pesan">{h.ok ? `${h.jam} WIB · ${h.pesan}` : h.pesan}</span>
        {h.ok && h.catatan ? <span className="hasil-pesan">{h.catatan}</span> : null}
      </div>
      <button type="button" className="hasil-x" aria-label="Tutup" onClick={onTutup}>
        <IkonSilang size={18} />
      </button>
    </div>
  );
}

const JENIS = [
  { v: "KARTU_HILANG", l: "Kartu hilang/rusak/tertinggal" },
  { v: "KAMERA_GAGAL", l: "Kamera atau pemindai gagal" },
  { v: "KONEKSI", l: "Koneksi terputus saat pindai" },
  { v: "LAINNYA", l: "Lainnya" },
] as const;

function ManualDialog({ buka, sesi, onTutup }: { buka: boolean; sesi: Sesi; onTutup: () => void }) {
  const toast = useToast();
  const [siswa, setSiswa] = useState<SiswaSaran | null>(null);
  const [jenis, setJenis] = useState<(typeof JENIS)[number]["v"]>("KARTU_HILANG");
  const [alasan, setAlasan] = useState("");
  const [jam, setJam] = useState("");
  const [sesiM, setSesiM] = useState<Sesi>(sesi);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  useEffect(() => {
    if (buka) {
      setSesiM(sesi);
      setGalat(null);
    }
  }, [buka, sesi]);
  return (
    <Dialog buka={buka} onTutup={onTutup} judul="Pencatatan manual">
      <form
        className="dialog-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!siswa) return setGalat("Pilih siswa terlebih dahulu.");
          setSibuk(true);
          setGalat(null);
          try {
            const r = await api<{ jam: string; terlambat: boolean; menitTerlambat: number }>("/api/v1/presensi/manual", {
              method: "POST",
              json: { siswaId: siswa.id, sesi: sesiM, jam: jam || null, jenis, alasan },
            });
            toast(`${siswa.nama}: ${sesiM === "MASUK" ? "masuk" : "pulang"} ${r.jam}${r.terlambat ? ` (terlambat ${r.menitTerlambat} menit)` : ""} tersimpan.`, "ok");
            setAlasan("");
            setJam("");
            onTutup();
          } catch (err) {
            setGalat(err instanceof Error ? err.message : "Gagal menyimpan.");
          } finally {
            setSibuk(false);
          }
        }}
      >
        <p className="hint">Untuk kartu hilang, kamera rusak, atau koneksi putus. Tercatat sebagai pencatatan manual atas nama Anda, dengan alasan.</p>
        <CariSiswa onPilih={setSiswa} autoFocus />
        <div className="grid-2">
          <label className="field">
            <span>Sesi</span>
            <select className="select" value={sesiM} onChange={(e) => setSesiM(e.target.value as Sesi)}>
              <option value="MASUK">Masuk</option>
              <option value="PULANG">Pulang</option>
            </select>
          </label>
          <label className="field">
            <span>Jam datang (kosong = sekarang)</span>
            <input type="time" className="input" value={jam} onChange={(e) => setJam(e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Penyebab</span>
          <select className="select" value={jenis} onChange={(e) => setJenis(e.target.value as typeof jenis)}>
            {JENIS.map((j) => (
              <option key={j.v} value={j.v}>{j.l}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Alasan (wajib)</span>
          <textarea className="textarea" value={alasan} onChange={(e) => setAlasan(e.target.value)} minLength={5} maxLength={500} required placeholder="Contoh: kartu tertinggal di rumah, siswa datang 06.55" />
        </label>
        {galat ? <div className="alert alert-error" role="alert">{galat}</div> : null}
        <div className="dialog-foot">
          <button type="button" className="btn btn-secondary" onClick={onTutup}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={sibuk} aria-busy={sibuk}>{sibuk ? "Menyimpan…" : "Simpan"}</button>
        </div>
      </form>
    </Dialog>
  );
}

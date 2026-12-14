"use client";

import QrScanner from "qr-scanner";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Sesi } from "@/domain/presensi";
import type { AktivitasPindaiHariIni, AktivitasPindaiItem, HasilPindai } from "@/lib/layanan";
import "@/app/pindai.css";
import {
  IkonCentang,
  IkonGantiKamera,
  IkonJam,
  IkonKamera,
  IkonPeringatan,
  IkonPindai,
  IkonSenyap,
  IkonSenter,
  IkonSilang,
  IkonSuara,
} from "./ikon";
import { Angka } from "./ui";

type OverlayState =
  | { kind: "idle" }
  | { kind: "checking"; keterangan: string }
  | { kind: "result"; hasil: HasilPindai }
  | { kind: "network"; payload: { isi?: string; nis?: string; sesi: Sesi; idempotencyKey: string }; pesan: string };

type KameraState = "idle" | "starting" | "active" | "denied" | "unavailable";

function sesiAwal(jamServer: string, pulangMulai: string | null): Sesi {
  if (!pulangMulai) return "MASUK";
  return jamServer >= pulangMulai ? "PULANG" : "MASUK";
}

function bunyi(ok: boolean, ulang = false, aktif = true) {
  if (!aktif || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.connect(ctx.destination);
    const nadaSatu = (freq: number, start: number, dur: number) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, ctx.currentTime + start);
      o.connect(g);
      o.start(ctx.currentTime + start);
      o.stop(ctx.currentTime + start + dur);
    };
    if (ok && !ulang) {
      nadaSatu(660, 0, 0.08);
      nadaSatu(880, 0.09, 0.12);
    } else if (ok && ulang) {
      nadaSatu(520, 0, 0.1);
    } else {
      nadaSatu(320, 0, 0.12);
      nadaSatu(250, 0.13, 0.16);
    }
    window.setTimeout(() => { void ctx.close().catch(() => undefined); }, 450);
  } catch {
    // Abaikan bila peramban memblokir audio otomatis.
  }
}

function labelHasilItem(item: AktivitasPindaiItem): { label: string; nada: string } {
  if (item.hasil === "TERCATAT") {
    if (item.sesi === "PULANG") return { label: "Pulang", nada: "is-pulang" };
    return item.terlambat ? { label: "Terlambat", nada: "is-late" } : { label: "Tepat waktu", nada: "is-ok" };
  }
  if (item.hasil === "SUDAH_TERCATAT") {
    return { label: "Sudah tercatat", nada: "" };
  }
  return { label: "Ditolak", nada: "is-err" };
}

function kelasOverlayIcon(h: HasilPindai): string {
  if (!h.ok) return "is-err";
  if (h.jenis === "SUDAH_TERCATAT") return "is-info";
  if (h.terlambat) return "is-late";
  return "is-ok";
}

export function Pemindai({ awal }: { awal: AktivitasPindaiHariIni }) {
  const [sesi, setSesi] = useState<Sesi>(() => sesiAwal(awal.jamServer, awal.jadwal?.pulangMulai ?? null));
  const [data, setData] = useState<AktivitasPindaiHariIni>(awal);
  const [kamera, setKamera] = useState<KameraState>("idle");
  const [galatKamera, setGalatKamera] = useState<string | null>(null);
  const [daftarKamera, setDaftarKamera] = useState<QrScanner.Camera[]>([]);
  const [indeksKamera, setIndeksKamera] = useState(0);
  const [adaSenter, setAdaSenter] = useState(false);
  const [senterNyala, setSenterNyala] = useState(false);
  const [suaraAktif, setSuaraAktif] = useState(true);
  const [nis, setNis] = useState("");
  const [overlay, setOverlay] = useState<OverlayState>({ kind: "idle" });
  const [memuatAktivitas, setMemuatAktivitas] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const sesiRef = useRef<Sesi>(sesi);
  const suaraRef = useRef<boolean>(suaraAktif);
  const inFlightRef = useRef(false);
  const heldQrRef = useRef<{ text: string; untilMs: number }>({ text: "", untilMs: 0 });
  const tutupTimerRef = useRef<number>(0);

  useEffect(() => {
    sesiRef.current = sesi;
  }, [sesi]);
  useEffect(() => {
    suaraRef.current = suaraAktif;
  }, [suaraAktif]);

  const segarkanAktivitas = useCallback(async () => {
    setMemuatAktivitas(true);
    try {
      const res = await fetch("/api/v1/pindai/aktivitas", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { accept: "application/json" },
      });
      if (res.status === 401) {
        window.location.href = `/api/auth/login?returnTo=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (!res.ok) return;
      const json = (await res.json().catch(() => null)) as { data?: AktivitasPindaiHariIni } | null;
      if (json?.data) setData(json.data);
    } catch {
      // Abaikan kesalahan latar belakang agar pemindaian tetap berjalan.
    } finally {
      setMemuatAktivitas(false);
    }
  }, []);

  useEffect(() => {
    let timer = 0;
    const jadwalkan = () => {
      window.clearInterval(timer);
      if (document.visibilityState === "visible") {
        timer = window.setInterval(() => { void segarkanAktivitas(); }, 10_000);
      }
    };
    const saatTerlihat = () => {
      if (document.visibilityState === "visible") void segarkanAktivitas();
      jadwalkan();
    };
    jadwalkan();
    document.addEventListener("visibilitychange", saatTerlihat);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", saatTerlihat);
    };
  }, [segarkanAktivitas]);

  const jadwalkanTutupOverlay = useCallback((ms: number) => {
    window.clearTimeout(tutupTimerRef.current);
    tutupTimerRef.current = window.setTimeout(() => {
      setOverlay((cur) => (cur.kind === "result" ? { kind: "idle" } : cur));
    }, ms);
  }, []);

  const kirimPindai = useCallback(
    async (payload: { isi?: string; nis?: string; sesi: Sesi; idempotencyKey: string }) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      window.clearTimeout(tutupTimerRef.current);
      setOverlay({
        kind: "checking",
        keterangan: payload.nis ? `NIS ${payload.nis}` : "Kartu QR siswa",
      });
      try {
        const res = await fetch("/api/v1/pindai", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.status === 401) {
          window.location.href = `/api/auth/login?returnTo=${encodeURIComponent(window.location.pathname)}`;
          return;
        }
        if (res.status >= 500) {
          setOverlay({ kind: "network", payload, pesan: "Layanan presensi sedang sibuk. Tekan Coba Lagi." });
          bunyi(false, false, suaraRef.current);
          return;
        }
        const json = (await res.json().catch(() => null)) as { data?: HasilPindai; error?: string } | null;
        if (!res.ok || !json?.data) {
          const pesan = json?.error || "Permintaan tidak dapat diproses.";
          const gagal: HasilPindai = {
            ok: false,
            kode: "FORMAT_QR",
            metode: payload.nis ? "NIS" : "QR",
            pesan,
            siswa: null,
          };
          setOverlay({ kind: "result", hasil: gagal });
          bunyi(false, false, suaraRef.current);
          jadwalkanTutupOverlay(2600);
          return;
        }
        const hasil = json.data;
        setOverlay({ kind: "result", hasil });
        bunyi(hasil.ok, hasil.ok && hasil.jenis === "SUDAH_TERCATAT", suaraRef.current);
        if (hasil.ok && payload.nis) setNis("");
        jadwalkanTutupOverlay(hasil.ok ? 2000 : 2600);
        void segarkanAktivitas();
      } catch {
        setOverlay({
          kind: "network",
          payload,
          pesan: "Koneksi terputus sebelum server mengonfirmasi presensi.",
        });
        bunyi(false, false, suaraRef.current);
      } finally {
        inFlightRef.current = false;
      }
    },
    [jadwalkanTutupOverlay, segarkanAktivitas],
  );

  const prosesQrTerbaca = useCallback(
    (rawText: string) => {
      const isi = rawText.trim();
      if (!isi) return;
      if (inFlightRef.current) return;
      const sekarang = Date.now();
      // Tahan pengulangan untuk kartu yang sama selama masih di depan kamera,
      // namun langsung reset bila kartu siswa berikutnya (isi berbeda) masuk.
      if (isi === heldQrRef.current.text && sekarang < heldQrRef.current.untilMs) {
        return;
      }
      heldQrRef.current = { text: isi, untilMs: sekarang + 3500 };
      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${sekarang}-${Math.random().toString(36).slice(2, 10)}`;
      void kirimPindai({ isi, sesi: sesiRef.current, idempotencyKey });
    },
    [kirimPindai],
  );

  const hentikanKamera = useCallback(() => {
    const s = scannerRef.current;
    scannerRef.current = null;
    if (s) {
      s.stop();
      s.destroy();
    }
    setAdaSenter(false);
    setSenterNyala(false);
    setKamera("idle");
  }, []);

  const nyalakanKamera = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    hentikanKamera();
    setGalatKamera(null);
    setKamera("starting");
    try {
      const tersedia = await QrScanner.hasCamera();
      if (!tersedia) {
        setKamera("unavailable");
        setGalatKamera("Perangkat ini tidak memiliki kamera aktif. Gunakan masukan NIS di bawah.");
        return;
      }
      const scanner = new QrScanner(
        video,
        (result) => {
          prosesQrTerbaca(result.data);
        },
        {
          returnDetailedScanResult: true,
          maxScansPerSecond: 12,
          preferredCamera: daftarKamera[indeksKamera]?.id ?? "environment",
          onDecodeError: () => undefined,
        },
      );
      scanner.setInversionMode("both");
      scannerRef.current = scanner;
      await scanner.start();
      setKamera("active");
      const list = await QrScanner.listCameras(true).catch(() => []);
      if (list.length) setDaftarKamera(list);
      const flash = await scanner.hasFlash().catch(() => false);
      setAdaSenter(flash);
      setSenterNyala(false);
    } catch (err) {
      scannerRef.current?.destroy();
      scannerRef.current = null;
      const msg = err instanceof Error ? err.message : "";
      const ditolak = /denied|permission|notallowed/i.test(msg);
      setKamera(ditolak ? "denied" : "unavailable");
      setGalatKamera(
        ditolak
          ? "Izin kamera ditolak peramban. Izinkan akses kamera di bilah alamat atau catat lewat NIS."
          : "Kamera gagal dinyalakan. Periksa apakah kamera dipakai aplikasi lain atau gunakan NIS.",
      );
    }
  }, [daftarKamera, hentikanKamera, indeksKamera, prosesQrTerbaca]);

  useEffect(() => {
    return () => {
      window.clearTimeout(tutupTimerRef.current);
      const s = scannerRef.current;
      scannerRef.current = null;
      if (s) {
        s.stop();
        s.destroy();
      }
    };
  }, []);

  const gantiKamera = async () => {
    if (daftarKamera.length < 2) return;
    const nextIdx = (indeksKamera + 1) % daftarKamera.length;
    setIndeksKamera(nextIdx);
    const nextCam = daftarKamera[nextIdx];
    if (scannerRef.current && nextCam) {
      await scannerRef.current.setCamera(nextCam.id).catch(() => undefined);
      const flash = await scannerRef.current.hasFlash().catch(() => false);
      setAdaSenter(flash);
      setSenterNyala(false);
    }
  };

  const toggleSenter = async () => {
    const s = scannerRef.current;
    if (!s || !adaSenter) return;
    await s.toggleFlash().catch(() => undefined);
    setSenterNyala(s.isFlashOn());
  };

  const submitNis = (e: React.FormEvent) => {
    e.preventDefault();
    const bersih = nis.trim();
    if (!bersih) return;
    const idempotencyKey =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    void kirimPindai({ nis: bersih, sesi, idempotencyKey });
  };

  const suksesReticle = overlay.kind === "result" && overlay.hasil.ok;

  return (
    <div className="pindai-wrap">
      <section className="pindai-kpi-grid" aria-label="Ringkasan presensi hari ini">
        <div className="pindai-kpi" style={{ ["--kpi-accent" as string]: "var(--hadir)" }}>
          <div className="pindai-kpi-head">
            <span className="pindai-kpi-label">Hadir Hari Ini</span>
            <span className="pindai-kpi-dot" aria-hidden="true" />
          </div>
          <div className="pindai-kpi-val"><Angka nilai={data.ringkas.hadir} /></div>
          <span className="pindai-kpi-sub">dari {data.totalSiswa.toLocaleString("id-ID")} siswa aktif</span>
        </div>

        <div className="pindai-kpi" style={{ ["--kpi-accent" as string]: "var(--telat)" }}>
          <div className="pindai-kpi-head">
            <span className="pindai-kpi-label">Terlambat</span>
            <span className="pindai-kpi-dot" aria-hidden="true" />
          </div>
          <div className="pindai-kpi-val"><Angka nilai={data.ringkas.terlambat} /></div>
          <span className="pindai-kpi-sub">
            {data.jadwal ? `Lewat pukul ${data.jadwal.batasMasuk} WIB` : "Mengikuti jadwal masuk"}
          </span>
        </div>

        <div className="pindai-kpi" style={{ ["--kpi-accent" as string]: "var(--blue)" }}>
          <div className="pindai-kpi-head">
            <span className="pindai-kpi-label">Sudah Pulang</span>
            <span className="pindai-kpi-dot" aria-hidden="true" />
          </div>
          <div className="pindai-kpi-val"><Angka nilai={data.ringkas.pulang} /></div>
          <span className="pindai-kpi-sub">
            {data.jadwal ? `Sesi pulang ${data.jadwal.pulangMulai}-${data.jadwal.pulangSelesai} WIB` : "Menunggu sesi pulang"}
          </span>
        </div>
      </section>

      {!data.hariEfektif && data.keterangan ? (
        <div className="pindai-banner" role="status">
          <IkonPeringatan size={18} />
          <span>{data.keterangan} Pemindaian QR pada tanggal ini akan ditolak otomatis.</span>
        </div>
      ) : null}

      <div className="pindai-grid">
        <section className="card pindai-scanner-card" aria-labelledby="judul-scanner">
          <div className="pindai-scanner-head">
            <div>
              <h2 id="judul-scanner" className="card-title">Scanner Presensi</h2>
              <p className="card-sub">
                {data.jadwal
                  ? `Masuk ${data.jadwal.masukMulai}-${data.jadwal.batasMasuk} · Pulang ${data.jadwal.pulangMulai}-${data.jadwal.pulangSelesai} WIB`
                  : "Arahkan kartu QR siswa ke area pindai"}
              </p>
            </div>

            <div className="pindai-mode-bar" role="radiogroup" aria-label="Mode sesi presensi">
              <button
                type="button"
                role="radio"
                aria-checked={sesi === "MASUK"}
                className={`pindai-mode-btn${sesi === "MASUK" ? " is-active" : ""}`}
                onClick={() => {
                  heldQrRef.current = { text: "", untilMs: 0 };
                  setSesi("MASUK");
                }}
              >
                Masuk
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={sesi === "PULANG"}
                className={`pindai-mode-btn${sesi === "PULANG" ? " is-active" : ""}`}
                onClick={() => {
                  heldQrRef.current = { text: "", untilMs: 0 };
                  setSesi("PULANG");
                }}
              >
                Pulang
              </button>
            </div>
          </div>

          <div className="pindai-prompt">
            <span className="pindai-prompt-badge" aria-hidden="true">
              <IkonPindai size={20} />
            </span>
            <p className="pindai-prompt-text">
              Pindai kartu pada area di bawah ({sesi === "MASUK" ? "Sesi Masuk" : "Sesi Pulang"})
            </p>
          </div>

          <div className="pindai-stage">
            <video ref={videoRef} className="pindai-video" playsInline muted />

            {kamera === "active" ? (
              <div className={`pindai-reticle${suksesReticle ? " is-ok" : ""}`} aria-hidden="true">
                <span className="pindai-corner tl" />
                <span className="pindai-corner tr" />
                <span className="pindai-corner bl" />
                <span className="pindai-corner br" />
                <span className="pindai-scanline" />
              </div>
            ) : (
              <div className="pindai-idle">
                <span className="pindai-idle-icon" aria-hidden="true">
                  <IkonKamera size={22} />
                </span>
                <strong>
                  {kamera === "starting"
                    ? "Menyalakan kamera..."
                    : kamera === "denied"
                      ? "Akses kamera diblokir"
                      : kamera === "unavailable"
                        ? "Kamera tidak tersedia"
                        : "Kamera belum aktif"}
                </strong>
                <p>{galatKamera ?? "Tekan Aktifkan Kamera untuk mulai memindai kartu QR siswa secara berurutan."}</p>
                {kamera !== "starting" ? (
                  <button type="button" className="btn btn-primary" onClick={() => void nyalakanKamera()}>
                    <IkonKamera size={17} /> Aktifkan Kamera
                  </button>
                ) : null}
              </div>
            )}

            {overlay.kind !== "idle" ? (
              <div className="pindai-overlay" role={overlay.kind === "result" && !overlay.hasil.ok ? "alert" : "status"} aria-live="polite">
                {overlay.kind === "checking" ? (
                  <div className="pindai-overlay-card">
                    <span className="pindai-overlay-icon is-load" aria-hidden="true">
                      <span className="pindai-spinner" />
                    </span>
                    <p className="pindai-overlay-title">Memeriksa presensi...</p>
                    <p className="pindai-overlay-meta">{overlay.keterangan}</p>
                  </div>
                ) : overlay.kind === "network" ? (
                  <div className="pindai-overlay-card">
                    <span className="pindai-overlay-icon is-err" aria-hidden="true">
                      <IkonPeringatan size={24} />
                    </span>
                    <p className="pindai-overlay-title">Presensi belum terkonfirmasi</p>
                    <p className="pindai-overlay-meta">{overlay.pesan}</p>
                    <div className="pindai-overlay-actions">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void kirimPindai(overlay.payload)}>
                        Coba Lagi
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOverlay({ kind: "idle" })}>
                        Tutup
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pindai-overlay-card">
                    <span className={`pindai-overlay-icon ${kelasOverlayIcon(overlay.hasil)}`} aria-hidden="true">
                      {!overlay.hasil.ok ? (
                        <IkonSilang size={24} />
                      ) : overlay.hasil.jenis === "SUDAH_TERCATAT" ? (
                        <IkonJam size={24} />
                      ) : (
                        <IkonCentang size={24} />
                      )}
                    </span>
                    <p className="pindai-overlay-title">
                      {overlay.hasil.ok ? overlay.hasil.pesan : "Tidak dapat mencatat"}
                    </p>
                    {overlay.hasil.siswa ? (
                      <p className="pindai-overlay-name">{overlay.hasil.siswa.nama}</p>
                    ) : null}
                    <p className="pindai-overlay-meta">
                      {overlay.hasil.siswa
                        ? `${overlay.hasil.siswa.nis}${overlay.hasil.siswa.kelas ? ` · ${overlay.hasil.siswa.kelas}` : ""}`
                        : overlay.hasil.ok
                          ? ""
                          : overlay.hasil.pesan}
                    </p>
                    {overlay.hasil.ok ? (
                      <p className="pindai-overlay-meta">
                        {`${overlay.hasil.jam} WIB${overlay.hasil.catatan ? ` · ${overlay.hasil.catatan}` : ""}`}
                      </p>
                    ) : overlay.hasil.siswa ? (
                      <p className="pindai-overlay-meta">{overlay.hasil.pesan}</p>
                    ) : null}
                    <div className="pindai-overlay-actions">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOverlay({ kind: "idle" })}>
                        Tutup
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <div className="pindai-toolbar">
            <div className="pindai-toolbar-group">
              {kamera === "active" ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={hentikanKamera}>
                  Matikan Kamera
                </button>
              ) : (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void nyalakanKamera()}>
                  <IkonKamera size={16} /> Aktifkan Kamera
                </button>
              )}
              {daftarKamera.length > 1 && kamera === "active" ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void gantiKamera()}>
                  <IkonGantiKamera size={16} /> Ganti Kamera
                </button>
              ) : null}
              {adaSenter && kamera === "active" ? (
                <button type="button" className="btn btn-secondary btn-sm" aria-pressed={senterNyala} onClick={() => void toggleSenter()}>
                  <IkonSenter size={16} /> {senterNyala ? "Matikan Senter" : "Senter"}
                </button>
              ) : null}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-pressed={suaraAktif}
              onClick={() => setSuaraAktif((v) => !v)}
            >
              {suaraAktif ? <IkonSuara size={16} /> : <IkonSenyap size={16} />}
              {suaraAktif ? "Bunyi Aktif" : "Senyap"}
            </button>
          </div>

          <div className="pindai-nis-box">
            <label htmlFor="input-nis-cadangan" className="pindai-nis-label">
              Cadangan bila kartu tertinggal atau kamera bermasalah (NIS)
            </label>
            <form className="pindai-nis-form" onSubmit={submitNis}>
              <input
                id="input-nis-cadangan"
                className="input"
                type="text"
                inputMode="numeric"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="Masukkan NIS siswa..."
                autoComplete="off"
              />
              <button type="submit" className="btn btn-primary" disabled={!nis.trim() || overlay.kind === "checking"}>
                Catat Presensi
              </button>
            </form>
          </div>
        </section>

        <section className="card pindai-act-card" aria-labelledby="judul-aktivitas">
          <div className="card-head">
            <div>
              <h2 id="judul-aktivitas" className="card-title">Aktivitas Terbaru</h2>
              <p className="card-sub">Pemindaian hari ini ({data.aktivitas.length} catatan)</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={memuatAktivitas}
              onClick={() => void segarkanAktivitas()}
            >
              {memuatAktivitas ? "Memuat..." : "Segarkan"}
            </button>
          </div>

          {data.aktivitas.length ? (
            <ul className="pindai-act-list">
              {data.aktivitas.map((item) => {
                const { label, nada } = labelHasilItem(item);
                return (
                  <li key={item.id} className="pindai-act-item">
                    <span className={`pindai-act-dot ${nada}`} aria-hidden="true" />
                    <div className="pindai-act-main">
                      <p className="pindai-act-name">{item.nama}</p>
                      <p className="pindai-act-sub">
                        {item.nis ? `${item.nis}${item.kelas ? ` · ${item.kelas}` : ""}` : item.sesi === "MASUK" ? "Sesi Masuk" : "Sesi Pulang"}
                      </p>
                    </div>
                    <div className="pindai-act-right">
                      <span className="pindai-act-time">{item.jam || "-"} WIB</span>
                      <span className={`pindai-act-tag ${nada}`}>
                        {item.sesi === "MASUK" ? "Masuk" : "Pulang"} · {label}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="empty">
              <b>Belum ada aktivitas pemindaian hari ini</b>
              Aktivitas masuk dan pulang akan muncul otomatis setelah siswa memindai kartu.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

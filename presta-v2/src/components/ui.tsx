"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import type { StatusTampil } from "@/domain/presensi";
import { LABEL_STATUS } from "@/domain/presensi";

/** Panggil API Presta; galat dari server dilempar sebagai Error berpesan bahasa Indonesia. */
export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...rest,
    headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), accept: "application/json", ...(rest.headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = (await res.json().catch(() => null)) as { data?: T; error?: string } | null;
  if (res.status === 401) {
    window.location.href = `/api/auth/login?returnTo=${encodeURIComponent(window.location.pathname)}`;
    throw new Error("Sesi berakhir, mengarahkan ke halaman masuk.");
  }
  if (!res.ok) throw new Error(data?.error || `Permintaan gagal (HTTP ${res.status}).`);
  return data?.data as T;
}

type Toast = { id: number; teks: string; nada: "ok" | "error" | "info" };
const ToastCtx = createContext<(teks: string, nada?: Toast["nada"]) => void>(() => undefined);

export function ToastHost({ children }: { children: React.ReactNode }) {
  const [daftar, setDaftar] = useState<Toast[]>([]);
  const tampil = useCallback((teks: string, nada: Toast["nada"] = "info") => {
    const id = Date.now() + Math.random();
    setDaftar((d) => [...d.slice(-2), { id, teks, nada }]);
    window.setTimeout(() => setDaftar((d) => d.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={tampil}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">
        {daftar.map((t) => (
          <div key={t.id} className={`toast${t.nada === "error" ? " is-error" : t.nada === "ok" ? " is-ok" : ""}`}>
            {t.teks}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}

export function StatusPill({ status, terlambat, menit }: { status: StatusTampil; terlambat?: boolean; menit?: number }) {
  if (status === "HADIR" && terlambat) {
    return <span className="st st-TERLAMBAT" title={menit ? `Terlambat ${menit} menit` : undefined}>Hadir · Terlambat{menit ? ` ${menit}′` : ""}</span>;
  }
  return <span className={`st st-${status}`}>{LABEL_STATUS[status]}</span>;
}

/** Dialog bawaan browser (showModal): fokus terkunci, Esc menutup, latar diklik menutup. */
export function Dialog({ buka, onTutup, judul, children, lebar }: { buka: boolean; onTutup: () => void; judul: string; children: React.ReactNode; lebar?: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (buka && !d.open) d.showModal?.();
    if (!buka && d.open) d.close();
  }, [buka]);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={id}
      style={lebar ? { width: `min(${lebar}px, calc(100vw - 24px))` } : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onTutup();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onTutup();
      }}
    >
      {buka ? (
        <div className="dialog-body">
          <div className="dialog-head">
            <h3 id={id}>{judul}</h3>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}

/** Pencarian siswa (nama/NIS) dengan saran. */
export type SiswaSaran = { id: string; nama: string; nis: string; kelas: string | null; kelasId: string | null };
export function CariSiswa({ onPilih, kelasId, label = "Siswa", autoFocus }: { onPilih: (s: SiswaSaran | null) => void; kelasId?: string | null; label?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<SiswaSaran[]>([]);
  const [pilih, setPilih] = useState<SiswaSaran | null>(null);
  const [aktif, setAktif] = useState(0);
  const id = useId();
  useEffect(() => {
    if (pilih || q.trim().length < 2) {
      setHasil([]);
      return;
    }
    const t = window.setTimeout(() => {
      api<SiswaSaran[]>(`/api/v1/siswa/cari?q=${encodeURIComponent(q.trim())}`)
        .then((r) => setHasil(kelasId ? r.filter((s) => s.kelasId === kelasId) : r))
        .catch(() => setHasil([]));
    }, 220);
    return () => window.clearTimeout(t);
  }, [q, pilih, kelasId]);
  const ambil = (s: SiswaSaran) => {
    setPilih(s);
    setQ(`${s.nama} · ${s.nis}`);
    setHasil([]);
    onPilih(s);
  };
  return (
    <div className="field" style={{ position: "relative" }}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        value={q}
        autoFocus={autoFocus}
        autoComplete="off"
        placeholder="Ketik nama atau NIS (min. 2 huruf)"
        role="combobox"
        aria-expanded={hasil.length > 0}
        aria-controls={`${id}-list`}
        onChange={(e) => {
          setQ(e.target.value);
          if (pilih) {
            setPilih(null);
            onPilih(null);
          }
          setAktif(0);
        }}
        onKeyDown={(e) => {
          if (!hasil.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setAktif((a) => Math.min(hasil.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setAktif((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            const s = hasil[aktif];
            if (s) ambil(s);
          }
        }}
      />
      {hasil.length ? (
        <ul id={`${id}-list`} role="listbox" className="saran">
          {hasil.map((s, i) => (
            <li key={s.id} role="option" aria-selected={i === aktif}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => ambil(s)}>
                <b>{s.nama}</b>
                <span>
                  {s.nis} · {s.kelas ?? "-"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Angka yang menghitung naik saat berubah (mati bila prefers-reduced-motion). */
export function Angka({ nilai }: { nilai: number }) {
  const [tampil, setTampil] = useState(nilai);
  const dari = useRef(nilai);
  useEffect(() => {
    const awal = dari.current;
    if (awal === nilai || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTampil(nilai);
      dari.current = nilai;
      return;
    }
    const mulai = performance.now();
    let raf = 0;
    const langkah = (t: number) => {
      const p = Math.min(1, (t - mulai) / 650);
      const e = 1 - Math.pow(1 - p, 3);
      setTampil(Math.round(awal + (nilai - awal) * e));
      if (p < 1) raf = requestAnimationFrame(langkah);
      else dari.current = nilai;
    };
    raf = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(raf);
  }, [nilai]);
  return <span className="tabular">{tampil.toLocaleString("id-ID")}</span>;
}

export function formatPersen(n: number | null) {
  return n === null ? "–" : `${String(n).replace(".", ",")}%`;
}

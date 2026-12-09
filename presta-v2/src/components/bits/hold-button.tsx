"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import "./bits.css";

/**
 * Tombol tahan untuk aksi berisiko (mengikuti pola "Hold Button" React Bits, ditulis ulang tanpa dependensi).
 * - Tahan mouse/jari atau tombol Spasi/Enter selama `durasi` ms. Melepas lebih awal membatalkan tanpa mengirim apa pun.
 * - Selama menunggu server, tombol terkunci; hasil ditampilkan pemanggil (toast) setelah server menjawab.
 */
export function HoldButton({
  children,
  onConfirm,
  durasi = 2000,
  disabled = false,
  className = "",
  keterangan,
}: {
  readonly children: ReactNode;
  readonly onConfirm: () => Promise<unknown> | unknown;
  readonly durasi?: number;
  readonly disabled?: boolean;
  readonly className?: string;
  /** Teks untuk pembaca layar, mis. "Tahan 2 detik untuk menghapus kontak Ibu Sintetis". */
  readonly keterangan: string;
}) {
  const [progres, setProgres] = useState(0);
  const [proses, setProses] = useState(false);
  const mulai = useRef<number | null>(null);
  const raf = useRef(0);

  const batal = useCallback(() => {
    mulai.current = null;
    cancelAnimationFrame(raf.current);
    setProgres(0);
  }, []);

  const jalan = useCallback(() => {
    if (disabled || proses || mulai.current !== null) return;
    mulai.current = performance.now();
    const langkah = async (t: number) => {
      if (mulai.current === null) return;
      const p = Math.min(1, (t - mulai.current) / durasi);
      setProgres(p);
      if (p < 1) {
        raf.current = requestAnimationFrame(langkah);
        return;
      }
      mulai.current = null;
      setProses(true);
      try {
        await onConfirm();
      } finally {
        setProses(false);
        setProgres(0);
      }
    };
    raf.current = requestAnimationFrame(langkah);
  }, [disabled, proses, durasi, onConfirm]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <button
      type="button"
      className={`bits-hold ${progres > 0 ? "is-tahan" : ""} ${proses ? "is-proses" : ""} ${className}`}
      style={{ ["--progres" as string]: progres }}
      disabled={disabled || proses}
      aria-label={keterangan}
      aria-busy={proses}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        jalan();
      }}
      onPointerUp={batal}
      onPointerCancel={batal}
      onPointerLeave={(e) => {
        if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) batal();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          jalan();
        } else if (e.key === " " || e.key === "Enter") e.preventDefault();
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") batal();
      }}
      onBlur={batal}
    >
      <span className="bits-hold-isi" aria-hidden="true" />
      {/* Label tetap sama selama ditahan supaya ukuran tombol tidak berubah di bawah jari/kursor. */}
      <span className="bits-hold-label">{children}</span>
      <span className="sr-only" aria-live="polite">{proses ? "Memproses" : progres > 0 ? "Terus tahan" : ""}</span>
    </button>
  );
}

"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import { LABEL_JENIS_NOTIFIKASI, type Notifikasi } from "@/domain/notifikasi";
import { useApi } from "./use-api";

type DataNotif = { versi: number; belumDibaca: number; total: number; item: Notifikasi[]; diperbarui: string };

const DISMISS_KEY = "eraport-glass-reminder-v2";

/**
 * Popup pengingat pelaporan & notifikasi bergaya frosted-glass iPhone di tengah layar,
 * konsisten dengan SENTRA, PRESTA, Tracer Study, E-Point, dan RIASEC.
 * - Muncul otomatis setiap kali pengguna masuk sesi eRapor bila belum melakukan pelaporan
 *   atau masih memiliki notifikasi belum dibaca.
 * - Dapat ditutup lewat tombol "Ingatkan nanti", klik latar, atau tombol Escape.
 */
export function NotifikasiPopup() {
  const { data } = useApi<DataNotif>("/api/v1/notifikasi");
  const [terbuka, setTerbuka] = React.useState(false);

  const belumDibaca = React.useMemo(
    () => (data?.item ?? []).filter((n) => !n.dibacaPada),
    [data?.item],
  );
  const signature = React.useMemo(
    () => (belumDibaca.length > 0 ? belumDibaca.map((n) => n.id).sort().join(",") : "reminder-pelaporan"),
    [belumDibaca],
  );

  React.useEffect(() => {
    if (!data) return;
    try {
      const ditutup = window.sessionStorage.getItem(DISMISS_KEY);
      if (ditutup === signature) return;
    } catch {
      // Abaikan bila sessionStorage tidak tersedia.
    }
    const timer = window.setTimeout(() => setTerbuka(true), 480);
    return () => window.clearTimeout(timer);
  }, [data, signature]);

  const tutup = React.useCallback(() => {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, signature);
    } catch {
      // Abaikan bila sessionStorage tidak tersedia.
    }
    setTerbuka(false);
  }, [signature]);

  React.useEffect(() => {
    if (!terbuka) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") tutup();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [terbuka, tutup]);

  if (!terbuka || typeof document === "undefined") return null;

  const ringkas = belumDibaca.slice(0, 3);
  const adaNotif = ringkas.length > 0;

  return createPortal(
    <div
      role="presentation"
      className="no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) tutup();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        background: "rgba(10, 15, 24, 0.36)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="eraport-notif-popup-title"
        style={{
          position: "relative",
          width: "100%",
          maxWidth: "400px",
          borderRadius: "28px",
          overflow: "hidden",
          color: "#0f172a",
          background: "linear-gradient(160deg, rgba(255,255,255,0.9) 0%, rgba(245,248,255,0.82) 100%)",
          backdropFilter: "blur(28px) saturate(190%)",
          WebkitBackdropFilter: "blur(28px) saturate(190%)",
          border: "1px solid rgba(255,255,255,0.82)",
          boxShadow:
            "0 28px 60px -18px rgba(10,20,38,0.38), inset 0 1px 0 rgba(255,255,255,0.95), 0 0 0 1px rgba(15,23,42,0.06)",
        }}
      >
        <div style={{ padding: "24px 22px 18px", textAlign: "center" }}>
          <div
            style={{
              width: "46px",
              height: "46px",
              margin: "0 auto",
              borderRadius: "14px",
              display: "grid",
              placeItems: "center",
              background: "rgba(18,53,104,0.1)",
              color: "#123568",
            }}
            aria-hidden="true"
          >
            <BellRing className="size-5" />
          </div>
          <p
            style={{
              margin: "12px 0 0",
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.11em",
              textTransform: "uppercase",
              color: "#123568",
            }}
          >
            Pengingat Pelaporan · eRapor
          </p>
          <h2
            id="eraport-notif-popup-title"
            style={{
              margin: "6px 0 0",
              fontSize: "18px",
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "#0f172a",
            }}
          >
            {adaNotif ? `${belumDibaca.length} notifikasi perlu ditinjau` : "Cek kelengkapan pelaporan eRapor"}
          </h2>

          {adaNotif ? (
            <ul style={{ margin: "12px 0 0", padding: 0, listStyle: "none", display: "grid", gap: "8px", textAlign: "left" }}>
              {ringkas.map((n) => (
                <li
                  key={n.id}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "16px",
                    background: "rgba(255,255,255,0.78)",
                    border: "1px solid rgba(15,23,42,0.08)",
                    fontSize: "12px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      fontSize: "10.5px",
                      color: "#64748b",
                    }}
                  >
                    <span style={{ fontWeight: 700, color: "#123568" }}>{LABEL_JENIS_NOTIFIKASI[n.jenis]}</span>
                    <span>
                      {formatTanggalIso(n.dibuatPada)} · {formatJam(n.dibuatPada)}
                    </span>
                  </div>
                  <div style={{ marginTop: "2px", fontWeight: 700, color: "#0f172a" }}>{n.judul}</div>
                  <div style={{ marginTop: "2px", color: "#475569" }}>{n.ringkasan}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: "8px 0 0", fontSize: "13.5px", lineHeight: 1.55, color: "#475569" }}>
              Pastikan nilai siswa, kesiapan rapor kelas, dan tindak lanjut akademik periode ini sudah diperbarui agar
              terpantau rapi di Humanis Insight
            </p>
          )}

          {belumDibaca.length > ringkas.length ? (
            <p style={{ margin: "8px 0 0", fontSize: "11.5px", color: "#64748b" }}>
              +{belumDibaca.length - ringkas.length} notifikasi belum dibaca lainnya
            </p>
          ) : null}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            borderTop: "1px solid rgba(15,23,42,0.09)",
            background: "rgba(255,255,255,0.45)",
          }}
        >
          <Link
            href="/notifikasi"
            onClick={tutup}
            style={{
              minHeight: "48px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRight: "1px solid rgba(15,23,42,0.09)",
              fontSize: "13.5px",
              fontWeight: 600,
              color: "#334155",
              textDecoration: "none",
            }}
          >
            Lihat Notifikasi
          </Link>
          <Link
            href="/rapor"
            onClick={tutup}
            style={{
              minHeight: "48px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "13.5px",
              fontWeight: 700,
              color: "#123568",
              textDecoration: "none",
            }}
          >
            Buka Pelaporan
          </Link>
        </div>
        <button
          type="button"
          onClick={tutup}
          style={{
            width: "100%",
            minHeight: "42px",
            border: 0,
            borderTop: "1px solid rgba(15,23,42,0.08)",
            background: "rgba(255,255,255,0.35)",
            fontSize: "12.5px",
            fontWeight: 500,
            color: "#64748b",
            cursor: "pointer",
          }}
        >
          Ingatkan nanti
        </button>
      </div>
    </div>,
    document.body,
  );
}

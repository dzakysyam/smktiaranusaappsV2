import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Halaman tidak ditemukan — Tracer Study SMK Tiara Nusa One",
};

export default function NotFound() {
  return (
    <main
      aria-labelledby="tracer-404-title"
      style={{
        position: "relative",
        isolation: "isolate",
        minHeight: "100svh",
        display: "grid",
        placeItems: "center",
        padding: "clamp(2rem, 6vw, 4rem) 1rem",
        overflow: "hidden",
        background: "radial-gradient(120% 80% at 50% 45%, #ffffff 0%, #f1f7f3 72%)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          zIndex: -1,
          transform: "translate(-50%, -62%)",
          fontSize: "clamp(9rem, 38vw, 30rem)",
          fontWeight: 800,
          lineHeight: 0.8,
          letterSpacing: "-0.06em",
          color: "#1D7347",
          opacity: 0.08,
          WebkitMaskImage: "linear-gradient(180deg, #000 35%, transparent 95%)",
          maskImage: "linear-gradient(180deg, #000 35%, transparent 95%)",
          userSelect: "none",
          pointerEvents: "none",
        }}
      >
        404
      </span>

      <div
        style={{
          width: "min(100%, 520px)",
          display: "grid",
          justifyItems: "center",
          gap: "0.6rem",
          textAlign: "center",
        }}
      >
        <span
          style={{
            display: "grid",
            placeItems: "center",
            width: "clamp(108px, 26vw, 144px)",
            aspectRatio: "1",
            borderRadius: "999px",
            background: "rgba(255, 255, 255, 0.86)",
            boxShadow: "0 16px 36px -14px rgba(29, 115, 71, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
            marginBottom: "0.5rem",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-tiara-nusa-sticker.png"
            alt="Logo SMK Tiara Nusa One"
            width={88}
            height={88}
            style={{ width: "64%", height: "auto", objectFit: "contain" }}
          />
        </span>

        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#1D7347" }}>
          Tracer Study <span style={{ color: "#123568" }}>SMK Tiara Nusa One</span>
        </p>
        <h1
          id="tracer-404-title"
          style={{
            margin: 0,
            fontSize: "clamp(1.6rem, 5vw, 2rem)",
            lineHeight: 1.15,
            fontWeight: 700,
            color: "#134e30",
          }}
        >
          Halaman tidak ditemukan
        </h1>
        <p style={{ margin: 0, maxWidth: "44ch", color: "#526071", fontSize: 15 }}>
          Halaman yang Anda cari mungkin sudah dipindahkan atau alamatnya salah.
        </p>

        <Link
          href="/"
          style={{
            marginTop: "0.65rem",
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5rem",
            minHeight: 48,
            padding: "0 1.45rem",
            borderRadius: 999,
            background: "#1D7347",
            color: "#ffffff",
            fontWeight: 600,
            fontSize: 14,
            textDecoration: "none",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Kembali ke Beranda</span>
        </Link>

        <p style={{ margin: "0.25rem 0 0", fontSize: 13.5, color: "#526071" }}>
          Sudah masuk?{" "}
          <Link href="/verifikasi" style={{ color: "#1D7347", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>
            Buka verifikasi
          </Link>
        </p>
      </div>
    </main>
  );
}

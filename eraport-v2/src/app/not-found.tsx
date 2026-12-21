import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Halaman tidak ditemukan — eRapor SMK Tiara Nusa One",
};

export default function TidakDitemukan() {
  return (
    <main
      aria-labelledby="eraport-404-title"
      style={{
        position: "relative",
        isolation: "isolate",
        minHeight: "100svh",
        display: "grid",
        placeItems: "center",
        padding: "clamp(2rem, 6vw, 4rem) 1rem",
        overflow: "hidden",
        background: "radial-gradient(120% 80% at 50% 45%, #ffffff 0%, #f2f5fa 72%)",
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
          color: "#123568",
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
            boxShadow: "0 16px 36px -14px rgba(18, 53, 104, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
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

        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#123568" }}>
          eRapor <span style={{ color: "#ea580c" }}>SMK Tiara Nusa One</span>
        </p>
        <h1
          id="eraport-404-title"
          style={{
            margin: 0,
            fontSize: "clamp(1.6rem, 5vw, 2rem)",
            lineHeight: 1.15,
            fontWeight: 700,
            color: "#123568",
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
            background: "#123568",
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
          <Link href="/dasbor" style={{ color: "#123568", fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>
            Buka dasbor
          </Link>
        </p>
      </div>
    </main>
  );
}

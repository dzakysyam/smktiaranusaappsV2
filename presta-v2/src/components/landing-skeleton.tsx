"use client";

import { useEffect, useState } from "react";

export function LandingSkeletonOverlay({ label = "Memuat pratinjau PRESTA" }: { label?: string }) {
  const [phase, setPhase] = useState<"visible" | "fading" | "hidden">("visible");

  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = window.setTimeout(() => setPhase("fading"), reduce ? 200 : 550);
    const t2 = window.setTimeout(() => setPhase("hidden"), reduce ? 350 : 850);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 70,
        background: "linear-gradient(180deg, #eef3fa 0%, #f8fafd 100%)",
        padding: "16px clamp(16px, 5vw, 72px) 32px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 24,
        opacity: phase === "fading" ? 0 : 1,
        pointerEvents: phase === "fading" ? "none" : "auto",
        transition: "opacity 260ms ease-out",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes presta-shimmer { to { background-position-x: -220%; } }
        .pr-sk-box {
          background: linear-gradient(105deg, #d3ddeb 25%, #ffffff 45%, #d3ddeb 65%);
          background-size: 220% 100%;
          animation: presta-shimmer 1.5s ease-in-out infinite;
        }
        .pr-sk-navy {
          background: linear-gradient(105deg, #9eb4d4 25%, #c7d5ea 45%, #9eb4d4 65%);
          background-size: 220% 100%;
          animation: presta-shimmer 1.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .pr-sk-box { animation: none; background: #d3ddeb; }
          .pr-sk-navy { animation: none; background: #9eb4d4; }
        }
      `}</style>

      {/* Split PillNav header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, maxWidth: 1120, width: "100%", margin: "0 auto" }}>
        <div className="pr-sk-box" style={{ width: 140, height: 42, borderRadius: 999 }} />
        <div className="pr-sk-box" style={{ width: 320, height: 42, borderRadius: 999 }} />
      </div>

      {/* 2-column split hero matching b-hero: left copy + right QR phone mockup */}
      <div style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", alignItems: "center", gap: 32 }}>
        <div style={{ display: "grid", gap: 14 }}>
          <div className="pr-sk-navy" style={{ width: 140, height: 22, borderRadius: 999 }} />
          <div className="pr-sk-box" style={{ width: "min(440px, 90%)", height: 52, borderRadius: 14 }} />
          <div className="pr-sk-box" style={{ width: "min(380px, 82%)", height: 18, borderRadius: 7 }} />
          <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
            <div className="pr-sk-navy" style={{ width: 148, height: 44, borderRadius: 12 }} />
            <div className="pr-sk-box" style={{ width: 136, height: 44, borderRadius: 12 }} />
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
            <div className="pr-sk-box" style={{ width: 110, height: 20, borderRadius: 999 }} />
            <div className="pr-sk-box" style={{ width: 120, height: 20, borderRadius: 999 }} />
            <div className="pr-sk-box" style={{ width: 96, height: 20, borderRadius: 999 }} />
          </div>
        </div>

        {/* Right phone QR scanner frame matching b-phone */}
        <div style={{ display: "flex", justifyContent: "center" }}>
          <div style={{ width: 240, height: 340, borderRadius: 32, padding: 16, background: "rgba(255,255,255,0.85)", border: "1px solid #d7e1ef", display: "grid", gap: 14, alignContent: "space-between" }}>
            <div className="pr-sk-box" style={{ width: 80, height: 10, borderRadius: 999, margin: "0 auto" }} />
            <div className="pr-sk-box" style={{ width: "100%", height: 170, borderRadius: 20 }} />
            <div className="pr-sk-navy" style={{ width: "100%", height: 48, borderRadius: 14 }} />
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
        <div className="pr-sk-box" style={{ height: 76, borderRadius: 16 }} />
        <div className="pr-sk-box" style={{ height: 76, borderRadius: 16 }} />
        <div className="pr-sk-box" style={{ height: 76, borderRadius: 16 }} />
      </div>
    </div>
  );
}

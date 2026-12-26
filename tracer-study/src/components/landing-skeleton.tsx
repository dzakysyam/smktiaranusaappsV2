"use client";

import { useEffect, useState } from "react";

export function LandingSkeletonOverlay({ label = "Memuat pratinjau Tracer Study" }: { label?: string }) {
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
        background: "#0c1310",
        padding: "16px clamp(16px, 5vw, 64px) 28px",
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
        @keyframes tracer-shimmer { to { background-position-x: -220%; } }
        .tr-sk-dark {
          background: linear-gradient(105deg, #16231d 25%, #243b30 45%, #16231d 65%);
          background-size: 220% 100%;
          animation: tracer-shimmer 1.5s ease-in-out infinite;
        }
        .tr-sk-mint {
          background: linear-gradient(105deg, #1d4a35 25%, #2f7554 45%, #1d4a35 65%);
          background-size: 220% 100%;
          animation: tracer-shimmer 1.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .tr-sk-dark { animation: none; background: #16231d; }
          .tr-sk-mint { animation: none; background: #1d4a35; }
        }
      `}</style>

      {/* Top navbar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", maxWidth: 1120, width: "100%", margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="tr-sk-dark" style={{ width: 36, height: 36, borderRadius: 10 }} />
          <div className="tr-sk-dark" style={{ width: 120, height: 16, borderRadius: 6 }} />
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div className="tr-sk-dark" style={{ width: 160, height: 32, borderRadius: 999 }} />
          <div className="tr-sk-mint" style={{ width: 130, height: 38, borderRadius: 999 }} />
        </div>
      </div>

      {/* Split hero matching HalftoneReveal + graduate career copy */}
      <div style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", alignItems: "center", gap: 28 }}>
        <div style={{ display: "grid", gap: 14 }}>
          <div className="tr-sk-mint" style={{ width: 164, height: 24, borderRadius: 999 }} />
          <div className="tr-sk-dark" style={{ width: "min(480px, 90%)", height: 48, borderRadius: 14 }} />
          <div className="tr-sk-dark" style={{ width: "min(400px, 80%)", height: 18, borderRadius: 7 }} />
          <div style={{ display: "flex", gap: 12, marginTop: 4 }}>
            <div className="tr-sk-mint" style={{ width: 150, height: 42, borderRadius: 999 }} />
            <div className="tr-sk-dark" style={{ width: 130, height: 42, borderRadius: 999 }} />
          </div>
        </div>
        <div className="tr-sk-dark" style={{ height: 260, borderRadius: 22, border: "1px solid rgba(255,255,255,0.08)" }} />
      </div>

      {/* 4-pillar feature cards */}
      <div style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
        <div className="tr-sk-dark" style={{ height: 84, borderRadius: 16 }} />
        <div className="tr-sk-dark" style={{ height: 84, borderRadius: 16 }} />
        <div className="tr-sk-dark" style={{ height: 84, borderRadius: 16 }} />
        <div className="tr-sk-dark" style={{ height: 84, borderRadius: 16 }} />
      </div>
    </div>
  );
}

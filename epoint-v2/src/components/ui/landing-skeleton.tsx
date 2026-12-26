"use client";

import { useEffect, useState } from "react";

export function LandingSkeletonOverlay({ label = "Memuat pratinjau E-Point" }: { label?: string }) {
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
        background: "#141c27",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "14px clamp(16px, 5vw, 64px) 28px",
        opacity: phase === "fading" ? 0 : 1,
        pointerEvents: phase === "fading" ? "none" : "auto",
        transition: "opacity 260ms ease-out",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes epoint-shimmer { to { background-position-x: -220%; } }
        .ep-sk-box {
          background: linear-gradient(105deg, #1f2a3a 25%, #2e3d52 45%, #1f2a3a 65%);
          background-size: 220% 100%;
          animation: epoint-shimmer 1.5s ease-in-out infinite;
        }
        .ep-sk-gold {
          background: linear-gradient(105deg, #6b5320 25%, #b58c36 45%, #6b5320 65%);
          background-size: 220% 100%;
          animation: epoint-shimmer 1.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .ep-sk-box { animation: none; background: #1f2a3a; }
          .ep-sk-gold { animation: none; background: #6b5320; }
        }
      `}</style>

      {/* Top header matching ep-nav-bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="ep-sk-box" style={{ width: 36, height: 36, borderRadius: 10 }} />
          <div style={{ display: "grid", gap: 5 }}>
            <div className="ep-sk-box" style={{ width: 68, height: 14, borderRadius: 5 }} />
            <div className="ep-sk-box" style={{ width: 150, height: 10, borderRadius: 4 }} />
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div className="ep-sk-box" style={{ width: 180, height: 14, borderRadius: 6 }} />
          <div className="ep-sk-gold" style={{ width: 136, height: 38, borderRadius: 999 }} />
        </div>
      </div>

      {/* Centered ScrollExpand media frame + centered title & formula bar */}
      <div style={{ display: "grid", justifyItems: "center", gap: 16, maxWidth: 820, width: "100%", margin: "0 auto" }}>
        <div className="ep-sk-box" style={{ width: "min(420px, 78vw)", height: "min(240px, 32vh)", borderRadius: 24, border: "1px solid rgba(255,255,255,0.08)" }} />
        <div className="ep-sk-gold" style={{ width: 200, height: 24, borderRadius: 999 }} />
        <div className="ep-sk-box" style={{ width: "min(600px, 88%)", height: 44, borderRadius: 12 }} />
        <div className="ep-sk-box" style={{ width: "min(480px, 76%)", height: 16, borderRadius: 6 }} />
        <div style={{ display: "flex", gap: 12 }}>
          <div className="ep-sk-gold" style={{ width: 150, height: 42, borderRadius: 999 }} />
          <div className="ep-sk-box" style={{ width: 140, height: 42, borderRadius: 999 }} />
        </div>
      </div>

      {/* Formula bar matching ep-formula-bar */}
      <div className="ep-sk-box" style={{ maxWidth: 760, width: "100%", margin: "0 auto", height: 64, borderRadius: 18, border: "1px solid rgba(255,255,255,0.08)" }} />
    </div>
  );
}

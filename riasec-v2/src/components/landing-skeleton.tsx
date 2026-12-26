"use client";

import { useEffect, useState } from "react";

export function LandingSkeletonOverlay({ label = "Memuat pratinjau RIASEC" }: { label?: string }) {
  const [phase, setPhase] = useState<"visible" | "fading" | "hidden">("visible");

  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = window.setTimeout(() => setPhase("fading"), reduce ? 120 : 240);
    const t2 = window.setTimeout(() => setPhase("hidden"), reduce ? 240 : 440);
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
        background: "#F7F6F1",
        display: "flex",
        flexDirection: "column",
        opacity: phase === "fading" ? 0 : 1,
        pointerEvents: phase === "fading" ? "none" : "auto",
        transition: "opacity 260ms ease-out",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes riasec-shimmer { to { background-position-x: -220%; } }
        .riasec-sk-light {
          background: linear-gradient(105deg, #dce4dc 25%, #f3f7f3 45%, #dce4dc 65%);
          background-size: 220% 100%;
          animation: riasec-shimmer 1.5s ease-in-out infinite;
        }
        .riasec-sk-dark {
          background: linear-gradient(105deg, #173728 25%, #23533d 45%, #173728 65%);
          background-size: 220% 100%;
          animation: riasec-shimmer 1.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .riasec-sk-light { animation: none; background: #dce4dc; }
          .riasec-sk-dark { animation: none; background: #173728; }
        }
      `}</style>

      {/* Header bar matching #F7F6F1 + PillNav + #0F2547 Masuk SSO */}
      <div style={{ borderBottom: "1px solid #D9E1D9", padding: "10px clamp(16px, 4vw, 48px)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="riasec-sk-light" style={{ width: 40, height: 40, borderRadius: 12 }} />
          <div style={{ display: "grid", gap: 5 }}>
            <div className="riasec-sk-light" style={{ width: 72, height: 14, borderRadius: 5 }} />
            <div className="riasec-sk-light" style={{ width: 112, height: 10, borderRadius: 4 }} />
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="riasec-sk-light" style={{ width: 220, height: 38, borderRadius: 999 }} />
          <div className="riasec-sk-light" style={{ width: 116, height: 40, borderRadius: 999, background: "#0F2547", opacity: 0.25 }} />
        </div>
      </div>

      {/* Dark forest-green hero (#0d2219) matching hero-sekolah-riasec */}
      <div style={{ background: "linear-gradient(135deg, #0d2219 0%, #143627 100%)", padding: "clamp(36px, 6vw, 72px) clamp(16px, 5vw, 64px)", flex: "1 1 auto", display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <div style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "grid", gap: 16 }}>
          <div className="riasec-sk-dark" style={{ width: 180, height: 26, borderRadius: 999 }} />
          <div className="riasec-sk-dark" style={{ width: "min(580px, 85%)", height: 48, borderRadius: 14 }} />
          <div className="riasec-sk-dark" style={{ width: "min(440px, 72%)", height: 18, borderRadius: 7 }} />
          <div style={{ display: "flex", gap: 12, marginTop: 4 }}>
            <div className="riasec-sk-dark" style={{ width: 168, height: 44, borderRadius: 999 }} />
            <div className="riasec-sk-dark" style={{ width: 144, height: 44, borderRadius: 999 }} />
          </div>
        </div>
      </div>

      {/* 4-part RIASEC instrument preview strip */}
      <div style={{ maxWidth: 1120, width: "100%", margin: "0 auto", padding: "20px clamp(16px, 4vw, 32px)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
        <div className="riasec-sk-light" style={{ height: 88, borderRadius: 16 }} />
        <div className="riasec-sk-light" style={{ height: 88, borderRadius: 16 }} />
        <div className="riasec-sk-light" style={{ height: 88, borderRadius: 16 }} />
        <div className="riasec-sk-light" style={{ height: 88, borderRadius: 16 }} />
      </div>
    </div>
  );
}

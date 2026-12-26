"use client";

import { useEffect, useState } from "react";

export function LandingSkeletonOverlay({ label = "Memuat pratinjau SENTRA TU" }: { label?: string }) {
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
        background: "#F8F3E8",
        padding: "24px clamp(16px, 5vw, 72px) 32px",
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
        @keyframes sentra-shimmer { to { background-position-x: -220%; } }
        .st-sk-cream {
          background: linear-gradient(105deg, #e5dac5 25%, #fdfaf3 45%, #e5dac5 65%);
          background-size: 220% 100%;
          animation: sentra-shimmer 1.5s ease-in-out infinite;
        }
        .st-sk-ink {
          background: linear-gradient(105deg, #c6bda8 25%, #ede6d7 45%, #c6bda8 65%);
          background-size: 220% 100%;
          animation: sentra-shimmer 1.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .st-sk-cream { animation: none; background: #e5dac5; }
          .st-sk-ink { animation: none; background: #c6bda8; }
        }
      `}</style>

      {/* Top nav on #F8F3E8 Cream */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", maxWidth: 1120, width: "100%", margin: "0 auto" }}>
        <div className="st-sk-cream" style={{ width: 160, height: 38, borderRadius: 12 }} />
        <div className="st-sk-ink" style={{ width: 120, height: 38, borderRadius: 999 }} />
      </div>

      {/* Left-aligned hero copy matching sentra-hero-copy */}
      <div style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "grid", gap: 16 }}>
        <div className="st-sk-cream" style={{ width: 220, height: 18, borderRadius: 6 }} />
        <div className="st-sk-ink" style={{ width: "min(560px, 86%)", height: 56, borderRadius: 14 }} />
        <div className="st-sk-cream" style={{ width: "min(400px, 72%)", height: 20, borderRadius: 7 }} />
        <div className="st-sk-ink" style={{ width: 170, height: 46, borderRadius: 999, marginTop: 6 }} />
      </div>

      {/* 7-desk workflow preview strip */}
      <div style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
        <div className="st-sk-cream" style={{ height: 84, borderRadius: 16 }} />
        <div className="st-sk-cream" style={{ height: 84, borderRadius: 16 }} />
        <div className="st-sk-cream" style={{ height: 84, borderRadius: 16 }} />
        <div className="st-sk-cream" style={{ height: 84, borderRadius: 16 }} />
      </div>
    </div>
  );
}

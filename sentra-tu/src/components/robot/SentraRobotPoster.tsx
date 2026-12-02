"use client";

import type { RobotExpression, RobotStamp } from "./robot-types";

type PosterProps = {
  expression?: RobotExpression;
  stamp?: RobotStamp;
  size?: "sm" | "md" | "lg";
  headOffset?: { x: number; y: number };
  staticOnly?: boolean;
};

const SIZE_MAP = {
  sm: { width: 88, height: 96 },
  md: { width: 164, height: 178 },
  lg: { width: 236, height: 256 },
} as const;

export function SentraRobotPoster({
  expression = "idle",
  stamp = null,
  size = "md",
  headOffset = { x: 0, y: 0 },
  staticOnly = false,
}: PosterProps) {
  const dims = SIZE_MAP[size];
  const hx = staticOnly ? 0 : Math.max(-7, Math.min(7, headOffset.x));
  const hy = staticOnly ? 0 : Math.max(-5, Math.min(5, headOffset.y));
  const headTransform = hx || hy ? `translate(${hx.toFixed(1)}, ${hy.toFixed(1)})` : undefined;

  return (
    <div className={`sentra-robot-poster is-${size} is-expr-${expression}`} aria-hidden="true">
      <svg
        viewBox="0 0 240 260"
        width={dims.width}
        height={dims.height}
        fill="none"
        className="sentra-robot-svg"
      >
        {/* Bayangan lembut di bawah badan */}
        <ellipse cx="120" cy="242" rx="46" ry="8" fill="#173B63" fillOpacity="0.12" />

        {/* Tangan kiri */}
        {expression === "wave" ? (
          <g className="robot-arm-left">
            <path d="M68 184 Q38 172 32 140" stroke="#CBD5E1" strokeWidth="11" strokeLinecap="round" />
            <circle cx="31" cy="134" r="9" fill="#173B63" />
          </g>
        ) : expression === "celebrate" ? (
          <g className="robot-arm-left">
            <path d="M68 182 Q36 164 34 126" stroke="#CBD5E1" strokeWidth="11" strokeLinecap="round" />
            <circle cx="34" cy="120" r="9" fill="#B9824A" />
          </g>
        ) : expression === "shrug" ? (
          <g className="robot-arm-left">
            <path d="M68 184 Q42 184 36 166" stroke="#CBD5E1" strokeWidth="10" strokeLinecap="round" />
            <path d="M24 162 L44 166" stroke="#173B63" strokeWidth="5" strokeLinecap="round" />
          </g>
        ) : (
          <g className="robot-arm-left">
            <path d="M68 184 Q48 192 44 210" stroke="#CBD5E1" strokeWidth="10" strokeLinecap="round" />
            <circle cx="44" cy="214" r="8" fill="#173B63" />
          </g>
        )}

        {/* Tangan kanan */}
        {expression === "point" ? (
          <g className="robot-arm-right">
            <path d="M172 182 Q198 178 214 166" stroke="#CBD5E1" strokeWidth="11" strokeLinecap="round" />
            <circle cx="218" cy="163" r="8" fill="#B9824A" />
          </g>
        ) : expression === "celebrate" ? (
          <g className="robot-arm-right">
            <path d="M172 182 Q204 164 206 126" stroke="#CBD5E1" strokeWidth="11" strokeLinecap="round" />
            <circle cx="206" cy="120" r="9" fill="#B9824A" />
          </g>
        ) : expression === "shrug" ? (
          <g className="robot-arm-right">
            <path d="M172 184 Q198 184 204 166" stroke="#CBD5E1" strokeWidth="10" strokeLinecap="round" />
            <path d="M196 166 L216 162" stroke="#173B63" strokeWidth="5" strokeLinecap="round" />
          </g>
        ) : expression === "think" ? (
          <g className="robot-arm-right">
            <path d="M172 184 Q194 172 178 148" stroke="#CBD5E1" strokeWidth="10" strokeLinecap="round" />
            <circle cx="174" cy="144" r="8" fill="#173B63" />
          </g>
        ) : (
          <g className="robot-arm-right">
            <path d="M172 184 Q192 192 196 210" stroke="#CBD5E1" strokeWidth="10" strokeLinecap="round" />
            <circle cx="196" cy="214" r="8" fill="#173B63" />
          </g>
        )}

        {/* Badan */}
        <rect x="70" y="166" width="100" height="58" rx="18" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="3" />
        <rect x="92" y="182" width="56" height="20" rx="6" fill="#102B47" />
        <rect x="98" y="189" width="28" height="6" rx="3" fill="#F6F3EC" fillOpacity="0.85" />
        <circle cx="156" cy="192" r="5" fill="#B9824A" />
        {/* Dudukan melayang */}
        <path d="M98 224 C98 235 142 235 142 224 Z" fill="#173B63" />

        {/* Leher */}
        <rect x="106" y="156" width="28" height="10" rx="4" fill="#173B63" />

        {/* Grup kepala (mengikuti pointer secara halus saat non-reduced-motion) */}
        <g transform={headTransform} className="robot-head-group">
          {/* Antena */}
          <line x1="120" y1="54" x2="120" y2="28" stroke="#173B63" strokeWidth="4" strokeLinecap="round" />
          <circle
            cx="120"
            cy="22"
            r="8"
            fill={expression === "celebrate" ? "#D4A263" : "#B9824A"}
            stroke="#173B63"
            strokeWidth="2.5"
          />
          {/* Telinga samping */}
          <rect x="34" y="88" width="14" height="36" rx="7" fill="#173B63" />
          <rect x="192" y="88" width="14" height="36" rx="7" fill="#173B63" />
          {/* Cangkang kepala */}
          <rect x="46" y="54" width="148" height="102" rx="26" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
          {/* Layar wajah gelap */}
          <rect x="62" y="70" width="116" height="70" rx="16" fill="#102B47" />

          {/* Ekspresi wajah pada layar */}
          {expression === "shrug" ? (
            <>
              <path d="M84 98 L106 90" stroke="#F6F3EC" strokeWidth="5" strokeLinecap="round" />
              <path d="M156 98 L134 90" stroke="#F6F3EC" strokeWidth="5" strokeLinecap="round" />
              <line x1="104" y1="120" x2="136" y2="120" stroke="#D4A263" strokeWidth="5" strokeLinecap="round" />
            </>
          ) : expression === "celebrate" ? (
            <>
              <path d="M84 99 Q96 84 108 99" stroke="#F6F3EC" strokeWidth="5" strokeLinecap="round" />
              <path d="M132 99 Q144 84 156 99" stroke="#F6F3EC" strokeWidth="5" strokeLinecap="round" />
              <path d="M96 114 Q120 132 144 114 Z" fill="#D4A263" />
            </>
          ) : expression === "think" ? (
            <>
              <circle cx="96" cy="95" r="7" fill="#F6F3EC" />
              <rect x="132" y="91" width="22" height="8" rx="4" fill="#F6F3EC" />
              <path d="M106 121 Q120 116 134 121" stroke="#D4A263" strokeWidth="4.5" strokeLinecap="round" />
            </>
          ) : expression === "point" ? (
            <>
              <rect x="88" y="91" width="20" height="10" rx="5" fill="#F6F3EC" />
              <rect x="134" y="91" width="20" height="10" rx="5" fill="#F6F3EC" />
              <path d="M104 117 Q122 127 140 117" stroke="#D4A263" strokeWidth="4.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <rect x="86" y="92" width="22" height="10" rx="5" fill="#F6F3EC" />
              <rect x="132" y="92" width="22" height="10" rx="5" fill="#F6F3EC" />
              <path d="M98 117 Q120 130 142 117" stroke="#D4A263" strokeWidth="5" strokeLinecap="round" />
            </>
          )}
        </g>
      </svg>

      {stamp ? <span className="sentra-robot-stamp">{stamp}</span> : null}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { SentraRobotPoster } from "./SentraRobotPoster";
import { ROBOT_GREETINGS, type RobotExpression, type RobotStamp } from "./robot-types";

const LazyRobotCanvas = dynamic(
  () => import("./SentraRobotCanvas").then(mod => mod.SentraRobotCanvas),
  { ssr: false },
);

function hasWebGlSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Satu robot SENTRA untuk landing dan /masuk.
 *
 * - WebGL (Three.js) dimuat saat mendekati viewport, motion diizinkan, dan WebGL tersedia.
 * - Poster SVG transparan tampil saat WebGL gagal, reduced motion aktif, atau sebelum canvas siap.
 * - Kepala dan mata mengikuti kursor dengan halus lalu kembali netral saat kursor diam atau keluar.
 * - Perangkat sentuh memakai mode ringan: arah pandang mengikuti sentuhan singkat lalu kembali.
 */
export function SentraRobot({
  expression = "idle",
  stamp = null,
  size = "md",
  enable3D = true,
  interactive = true,
  pointAtCta = false,
  greetingText,
  className = "",
}: {
  expression?: RobotExpression;
  stamp?: RobotStamp;
  size?: "sm" | "md" | "lg";
  enable3D?: boolean;
  interactive?: boolean;
  pointAtCta?: boolean;
  greetingText?: string;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [coarse, setCoarse] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  const [inViewport, setInViewport] = useState(false);
  const [webgl, setWebgl] = useState<"unknown" | "ok" | "failed">("unknown");
  const [canvasReady, setCanvasReady] = useState(false);
  const [target, setTarget] = useState<{ x: number; y: number } | null>(null);
  const [tappedGreeting, setTappedGreeting] = useState<string | null>(null);
  const greetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointerMq = window.matchMedia("(pointer: coarse)");
    const sync = () => {
      setReducedMotion(mq.matches);
      setCoarse(pointerMq.matches);
    };
    sync();
    mq.addEventListener("change", sync);
    pointerMq.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      pointerMq.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const preload = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          setNearViewport(true);
          preload.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    const visibility = new IntersectionObserver(
      entries => setInViewport(entries.some(e => e.isIntersecting)),
      { rootMargin: "40px 0px" },
    );
    preload.observe(el);
    visibility.observe(el);
    return () => {
      preload.disconnect();
      visibility.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!enable3D || reducedMotion || !nearViewport || webgl !== "unknown") return;
    const id = window.setTimeout(() => setWebgl(hasWebGlSupport() ? "ok" : "failed"), 0);
    return () => window.clearTimeout(id);
  }, [enable3D, reducedMotion, nearViewport, webgl]);

  const scheduleNeutral = useCallback((ms: number) => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => setTarget(null), ms);
  }, []);

  // Kursor mouse: ikuti selama berada di layar, kembali netral setelah diam 1,6 detik atau keluar jendela.
  useEffect(() => {
    if (!interactive || reducedMotion || coarse || !inViewport) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = wrapRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const nx = (e.clientX - (r.left + r.width / 2)) / Math.max(320, window.innerWidth * 0.45);
      const ny = (e.clientY - (r.top + r.height * 0.4)) / Math.max(260, window.innerHeight * 0.45);
      setTarget({ x: Math.max(-1, Math.min(1, nx)), y: Math.max(-1, Math.min(1, ny)) });
      scheduleNeutral(1600);
    };
    const onLeave = () => setTarget(null);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [interactive, reducedMotion, coarse, inViewport, scheduleNeutral]);

  useEffect(
    () => () => {
      if (greetTimerRef.current) clearTimeout(greetTimerRef.current);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    },
    [],
  );

  const handleReady = useCallback(() => setCanvasReady(true), []);
  const handleFallback = useCallback(() => {
    setWebgl("failed");
    setCanvasReady(false);
  }, []);

  const effectiveExpression: RobotExpression = pointAtCta ? "point" : expression;
  const effectiveTarget = pointAtCta ? { x: -0.65, y: 0.2 } : target;

  function greet(e?: React.PointerEvent<HTMLButtonElement> | React.MouseEvent<HTMLButtonElement>) {
    if (!interactive) return;
    if (e && "pointerType" in e && e.pointerType === "touch" && !reducedMotion) {
      const r = e.currentTarget.getBoundingClientRect();
      setTarget({
        x: Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 140)),
        y: Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 140)),
      });
      scheduleNeutral(900);
    }
    setTappedGreeting(greetingText ?? ROBOT_GREETINGS[effectiveExpression]);
    if (greetTimerRef.current) clearTimeout(greetTimerRef.current);
    greetTimerRef.current = setTimeout(() => setTappedGreeting(null), 2600);
  }

  const show3D = enable3D && !reducedMotion && webgl === "ok";
  const posterOffset =
    reducedMotion || !interactive || !effectiveTarget
      ? { x: 0, y: 0 }
      : { x: effectiveTarget.x * 6, y: effectiveTarget.y * 4.5 };

  const visual = (
    <div
      className={`sentra-robot-stage is-${size}`}
      data-robot-mode={canvasReady ? "webgl" : "poster"}
    >
      {!canvasReady ? (
        <SentraRobotPoster
          expression={effectiveExpression}
          stamp={stamp}
          size={size}
          headOffset={posterOffset}
          staticOnly={reducedMotion || !interactive}
        />
      ) : null}
      {show3D ? (
        <LazyRobotCanvas
          expression={effectiveExpression}
          pointerTarget={effectiveTarget}
          visible={inViewport}
          lite={coarse}
          onReady={handleReady}
          onFallback={handleFallback}
        />
      ) : null}
      {canvasReady && stamp ? <span className="sentra-robot-stamp">{stamp}</span> : null}
    </div>
  );

  return (
    <div ref={wrapRef} className={`sentra-robot-wrap ${className}`.trim()}>
      {interactive ? (
        <button
          type="button"
          className="sentra-robot-trigger"
          aria-label="Sapa pemandu SENTRA"
          onClick={greet}
          onPointerDown={e => {
            if (e.pointerType === "touch") greet(e);
          }}
        >
          {visual}
        </button>
      ) : (
        visual
      )}
      <p role="status" aria-live="polite" className={`sentra-robot-bubble${tappedGreeting ? "" : " is-empty"}`}>
        {tappedGreeting ?? ""}
      </p>
    </div>
  );
}

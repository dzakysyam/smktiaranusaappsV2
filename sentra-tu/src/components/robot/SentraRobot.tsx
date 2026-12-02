"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { SentraRobotPoster } from "./SentraRobotPoster";
import { ROBOT_GREETINGS, type RobotExpression, type RobotStamp } from "./robot-types";

const LazyRobotCanvas = dynamic(
  () => import("./SentraRobotCanvas").then(mod => mod.SentraRobotCanvas),
  { ssr: false },
);

const MODEL_URL = "/models/sentra-robot.glb";

let cachedModelAvailable: boolean | null = null;

function hasWebGlSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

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
  const [visible, setVisible] = useState(true);
  const [canMount3D, setCanMount3D] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [tappedGreeting, setTappedGreeting] = useState<string | null>(null);
  const greetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const effectiveExpression: RobotExpression = pointAtCta ? "point" : expression;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener("change", syncMotion);
    return () => mq.removeEventListener("change", syncMotion);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      entries => {
        setVisible(entries.some(e => e.isIntersecting));
      },
      { rootMargin: "120px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Muat kode 3D hanya setelah konten utama tampil, WebGL aktif, reduced-motion mati, dan file GLB tersedia.
  useEffect(() => {
    if (!enable3D || reducedMotion || !visible) return;
    if (!hasWebGlSupport()) return;

    let cancelled = false;
    const checkAsset = async () => {
      if (cachedModelAvailable === null) {
        try {
          const res = await fetch(MODEL_URL, { method: "HEAD" });
          cachedModelAvailable = res.ok;
        } catch {
          cachedModelAvailable = false;
        }
      }
      if (!cancelled && cachedModelAvailable) {
        setCanMount3D(true);
      }
    };

    const timer = window.setTimeout(() => {
      void checkAsset();
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enable3D, reducedMotion, visible]);

  // Ikuti pointer secara halus (nonaktif saat reduced-motion atau non-interaktif)
  useEffect(() => {
    if (!interactive || reducedMotion || !visible || typeof window === "undefined") return;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / 360));
      const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / 280));
      setPointer({ x: nx, y: ny });
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [interactive, reducedMotion, visible]);

  useEffect(() => {
    return () => {
      if (greetTimerRef.current) clearTimeout(greetTimerRef.current);
      if (touchResetRef.current) clearTimeout(touchResetRef.current);
    };
  }, []);

  const handleReady = useCallback(() => setCanvasReady(true), []);
  const handleFallback = useCallback(() => {
    setCanMount3D(false);
    setCanvasReady(false);
  }, []);

  function triggerGreeting(e: React.MouseEvent | React.TouchEvent) {
    if (!interactive) return;
    if ("touches" in e && e.touches.length > 0 && !reducedMotion) {
      const el = wrapRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const t = e.touches[0];
        const nx = Math.max(-1, Math.min(1, (t.clientX - (rect.left + rect.width / 2)) / 120));
        const ny = Math.max(-1, Math.min(1, (t.clientY - (rect.top + rect.height / 2)) / 120));
        setPointer({ x: nx, y: ny });
        if (touchResetRef.current) clearTimeout(touchResetRef.current);
        touchResetRef.current = setTimeout(() => setPointer({ x: 0, y: 0 }), 700);
      }
    }
    const msg = greetingText ?? ROBOT_GREETINGS[effectiveExpression];
    setTappedGreeting(msg);
    if (greetTimerRef.current) clearTimeout(greetTimerRef.current);
    greetTimerRef.current = setTimeout(() => setTappedGreeting(null), 2600);
  }

  const headOffset = reducedMotion || !interactive
    ? { x: 0, y: 0 }
    : pointAtCta
      ? { x: -4.5, y: 2 }
      : { x: pointer.x * 6, y: pointer.y * 4.5 };

  const visual = (
    <div className="sentra-robot-stage">
      {!canvasReady ? (
        <SentraRobotPoster
          expression={effectiveExpression}
          stamp={stamp}
          size={size}
          headOffset={headOffset}
          staticOnly={reducedMotion || !interactive}
        />
      ) : null}
      {canMount3D && !reducedMotion ? (
        <LazyRobotCanvas
          modelUrl={MODEL_URL}
          expression={effectiveExpression}
          pointerTarget={pointAtCta ? { x: -0.65, y: 0.2 } : pointer}
          visible={visible}
          onReady={handleReady}
          onFallback={handleFallback}
        />
      ) : null}
    </div>
  );

  return (
    <div ref={wrapRef} className={`sentra-robot-wrap ${className}`.trim()}>
      {interactive ? (
        <button
          type="button"
          className="sentra-robot-trigger"
          aria-label="Sapa pemandu berkas SENTRA"
          onClick={triggerGreeting}
          onTouchStart={triggerGreeting}
        >
          {visual}
        </button>
      ) : (
        visual
      )}
      {tappedGreeting ? (
        <p role="status" aria-live="polite" className="sentra-robot-bubble">
          {tappedGreeting}
        </p>
      ) : null}
    </div>
  );
}

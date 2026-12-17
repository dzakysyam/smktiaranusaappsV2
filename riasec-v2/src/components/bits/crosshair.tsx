"use client";

import { useEffect, useRef, type CSSProperties, type RefObject } from "react";

export type CrosshairLineStyle = "solid" | "dashed" | "dotted";
export type CrosshairTargetEffect = "lock" | "glitch" | "none";
export type CrosshairBlendMode = "normal" | "difference";

export interface CrosshairProps {
  color?: string;
  containerRef?: RefObject<HTMLElement | null> | null;
  thickness?: number;
  opacity?: number;
  lineStyle?: CrosshairLineStyle;
  gap?: number;
  fade?: number;
  smoothing?: number;
  showCoordinates?: boolean;
  targetEffect?: CrosshairTargetEffect;
  targetSelector?: string;
  clickPulse?: boolean;
  hideCursor?: boolean;
  blendMode?: CrosshairBlendMode;
  className?: string;
  style?: CSSProperties;
}

const FONT = "500 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function toRgb(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = "#000000";
  ctx.fillStyle = color;
  const value = String(ctx.fillStyle);
  if (value.startsWith("#") && value.length >= 7) {
    const hex = parseInt(value.slice(1, 7), 16);
    return { r: (hex >> 16) & 255, g: (hex >> 8) & 255, b: hex & 255, a: 1 };
  }
  const parts = value.match(/[\d.]+/g)?.map(Number) ?? [11, 81, 70, 1];
  return { r: parts[0] ?? 11, g: parts[1] ?? 81, b: parts[2] ?? 70, a: parts[3] ?? 1 };
}

type RectBox = { x: number; y: number; w: number; h: number };
type Pulse = { x: number; y: number; born: number };

export default function Crosshair({
  color = "#0B5146",
  containerRef = null,
  thickness = 1,
  opacity = 0.85,
  lineStyle = "solid",
  gap = 0,
  fade = 0,
  smoothing = 0.35,
  showCoordinates = true,
  targetEffect = "lock",
  targetSelector = "a, button, [data-crosshair-target]",
  clickPulse = true,
  hideCursor = false,
  blendMode = "normal",
  className = "",
  style,
}: CrosshairProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wakeRef = useRef<(() => void) | null>(null);

  const settingsRef = useRef({
    color,
    thickness: clamp(thickness, 0.5, 8),
    opacity: clamp(opacity, 0, 1),
    lineStyle,
    gap: Math.max(0, gap),
    fade: clamp(fade, 0, 1),
    smoothing: clamp(smoothing, 0, 1),
    showCoordinates,
    targetEffect,
    targetSelector,
    clickPulse,
    hideCursor,
  });

  settingsRef.current = {
    color,
    thickness: clamp(thickness, 0.5, 8),
    opacity: clamp(opacity, 0, 1),
    lineStyle,
    gap: Math.max(0, gap),
    fade: clamp(fade, 0, 1),
    smoothing: clamp(smoothing, 0, 1),
    showCoordinates,
    targetEffect,
    targetSelector,
    clickPulse,
    hideCursor,
  };

  useEffect(() => {
    wakeRef.current?.();
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    if (coarsePointer) return undefined;

    const host = containerRef?.current ?? null;
    const cursorOwner = host ?? document.documentElement;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;
    let lastTs = 0;

    let active = false;
    let visibleAlpha = 0;
    let pointerX = 0;
    let pointerY = 0;
    let currentX = 0;
    let currentY = 0;
    let initialized = false;

    let lockedEl: HTMLElement | null = null;
    let lockedRect: RectBox | null = null;
    let drawRect: RectBox | null = null;
    let lockAlpha = 0;

    const pulses: Pulse[] = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (host) {
        const r = host.getBoundingClientRect();
        width = Math.max(1, r.width);
        height = Math.max(1, r.height);
      } else {
        width = window.innerWidth;
        height = window.innerHeight;
      }
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wake();
    };

    const getLocalCoords = (clientX: number, clientY: number) => {
      if (!host) return { x: clientX, y: clientY, inside: true };
      const r = host.getBoundingClientRect();
      const x = clientX - r.left;
      const y = clientY - r.top;
      const inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      return { x, y, inside };
    };

    const measureElement = (el: HTMLElement): RectBox => {
      const r = el.getBoundingClientRect();
      if (!host) return { x: r.left, y: r.top, w: r.width, h: r.height };
      const hr = host.getBoundingClientRect();
      return { x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height };
    };

    const updateTarget = (clientX: number, clientY: number) => {
      const s = settingsRef.current;
      if (s.targetEffect === "none" || !s.targetSelector) {
        lockedEl = null;
        lockedRect = null;
        return;
      }
      const el = document.elementFromPoint(clientX, clientY);
      const match = el instanceof Element ? el.closest(s.targetSelector) : null;
      if (match instanceof HTMLElement && (!host || host.contains(match))) {
        lockedEl = match;
        lockedRect = measureElement(match);
      } else {
        lockedEl = null;
        lockedRect = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pos = getLocalCoords(e.clientX, e.clientY);
      if (!pos.inside) {
        active = false;
        lockedEl = null;
        lockedRect = null;
        wake();
        return;
      }
      pointerX = pos.x;
      pointerY = pos.y;
      if (!initialized) {
        currentX = pos.x;
        currentY = pos.y;
        initialized = true;
      }
      active = true;
      updateTarget(e.clientX, e.clientY);
      wake();
    };

    const onPointerLeave = () => {
      active = false;
      lockedEl = null;
      lockedRect = null;
      wake();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!settingsRef.current.clickPulse) return;
      const pos = getLocalCoords(e.clientX, e.clientY);
      if (!pos.inside) return;
      pulses.push({ x: pos.x, y: pos.y, born: performance.now() });
      if (pulses.length > 6) pulses.shift();
      wake();
    };

    const drawStroke = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      rgb: { r: number; g: number; b: number },
      alpha: number,
      fadeAmt: number,
      cx: number,
      cy: number,
    ) => {
      if (fadeAmt > 0.01) {
        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        const midX = (x1 + x2) / 2;
        const dist = Math.hypot(x2 - x1, y2 - y1) || 1;
        const tC = clamp(
          Math.abs(x2 - x1) > Math.abs(y2 - y1) ? (cx - x1) / (x2 - x1 || 1) : (cy - y1) / (y2 - y1 || 1),
          0,
          1,
        );
        void midX;
        void dist;
        const edgeAlpha = alpha * (1 - fadeAmt);
        grad.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${edgeAlpha})`);
        grad.addColorStop(tC, `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`);
        grad.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},${edgeAlpha})`);
        ctx.strokeStyle = grad;
      } else {
        ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
      }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    const render = (now: number) => {
      raf = 0;
      const dt = lastTs ? Math.min((now - lastTs) / 1000, 0.05) : 0.016;
      lastTs = now;
      const s = settingsRef.current;

      const targetVis = active ? 1 : 0;
      const visLerp = 1 - Math.exp(-14 * dt);
      visibleAlpha += (targetVis - visibleAlpha) * visLerp;

      const smoothFactor = reducedMotion || s.smoothing <= 0.001
        ? 1
        : 1 - Math.exp(-(1 / Math.max(0.04, s.smoothing * 0.42)) * dt);
      currentX += (pointerX - currentX) * smoothFactor;
      currentY += (pointerY - currentY) * smoothFactor;

      if (lockedEl && active) {
        lockedRect = measureElement(lockedEl);
      }

      const targetLock = lockedRect && active ? 1 : 0;
      lockAlpha += (targetLock - lockAlpha) * (1 - Math.exp(-16 * dt));
      if (lockedRect) {
        if (!drawRect) {
          drawRect = { ...lockedRect };
        } else {
          const rLerp = 1 - Math.exp(-18 * dt);
          drawRect.x += (lockedRect.x - drawRect.x) * rLerp;
          drawRect.y += (lockedRect.y - drawRect.y) * rLerp;
          drawRect.w += (lockedRect.w - drawRect.w) * rLerp;
          drawRect.h += (lockedRect.h - drawRect.h) * rLerp;
        }
      } else if (lockAlpha < 0.02) {
        drawRect = null;
      }

      ctx.clearRect(0, 0, width, height);

      const rgb = toRgb(ctx, s.color);
      const baseAlpha = visibleAlpha * s.opacity * rgb.a;

      if (baseAlpha > 0.005) {
        ctx.save();
        ctx.lineWidth = s.thickness;
        if (s.lineStyle === "dashed") {
          ctx.setLineDash([6, 5]);
        } else if (s.lineStyle === "dotted") {
          ctx.setLineDash([2, 4]);
        } else {
          ctx.setLineDash([]);
        }

        let jitterX = 0;
        let jitterY = 0;
        if (s.targetEffect === "glitch" && lockAlpha > 0.1 && !reducedMotion) {
          jitterX = Math.sin(now * 0.08) * 2.5 * lockAlpha;
          jitterY = Math.cos(now * 0.11) * 1.8 * lockAlpha;
        }

        const x = Math.round(currentX + jitterX) + 0.5;
        const y = Math.round(currentY + jitterY) + 0.5;
        const g = s.gap;

        // Horizontal line (with optional center gap)
        if (g > 0) {
          drawStroke(0, y, Math.max(0, x - g), y, rgb, baseAlpha * 0.45, s.fade, x, y);
          drawStroke(Math.min(width, x + g), y, width, y, rgb, baseAlpha * 0.45, s.fade, x, y);
          drawStroke(x, 0, x, Math.max(0, y - g), rgb, baseAlpha * 0.45, s.fade, x, y);
          drawStroke(x, Math.min(height, y + g), x, height, rgb, baseAlpha * 0.45, s.fade, x, y);
        } else {
          drawStroke(0, y, width, y, rgb, baseAlpha * 0.38, s.fade, x, y);
          drawStroke(x, 0, x, height, rgb, baseAlpha * 0.38, s.fade, x, y);
        }

        // Center reticle dot when hiding cursor or subtle tick
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${baseAlpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(currentX, currentY, s.hideCursor ? 3 : 2, 0, Math.PI * 2);
        ctx.fill();

        // Corner brackets on locked target
        if (s.targetEffect === "lock" && drawRect && lockAlpha > 0.02) {
          const pad = 5;
          const bx = drawRect.x - pad;
          const by = drawRect.y - pad;
          const bw = drawRect.w + pad * 2;
          const bh = drawRect.h + pad * 2;
          const arm = clamp(Math.min(bw, bh) * 0.25, 8, 16);
          const bAlpha = baseAlpha * lockAlpha;

          ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${bAlpha})`;
          ctx.lineWidth = Math.max(1.5, s.thickness);
          ctx.beginPath();
          // Top-left
          ctx.moveTo(bx, by + arm);
          ctx.lineTo(bx, by);
          ctx.lineTo(bx + arm, by);
          // Top-right
          ctx.moveTo(bx + bw - arm, by);
          ctx.lineTo(bx + bw, by);
          ctx.lineTo(bx + bw, by + arm);
          // Bottom-right
          ctx.moveTo(bx + bw, by + bh - arm);
          ctx.lineTo(bx + bw, by + bh);
          ctx.lineTo(bx + bw - arm, by + bh);
          // Bottom-left
          ctx.moveTo(bx + arm, by + bh);
          ctx.lineTo(bx, by + bh);
          ctx.lineTo(bx, by + bh - arm);
          ctx.stroke();

          if (s.showCoordinates) {
            const dimLabel = `${Math.round(drawRect.w)}×${Math.round(drawRect.h)}`;
            ctx.font = FONT;
            const metrics = ctx.measureText(dimLabel);
            const tw = metrics.width + 10;
            const tx = clamp(bx + bw - tw, 8, width - tw - 8);
            const ty = by > 24 ? by - 6 : by + bh + 14;
            ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${bAlpha * 0.14})`;
            ctx.fillRect(tx - 2, ty - 11, tw, 15);
            ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${bAlpha})`;
            ctx.fillText(dimLabel, tx + 3, ty);
          }
        }

        // Edge coordinate labels
        if (s.showCoordinates) {
          ctx.font = FONT;
          const xText = `X ${Math.round(currentX)}`;
          const yText = `Y ${Math.round(currentY)}`;
          const xW = ctx.measureText(xText).width + 8;
          const yW = ctx.measureText(yText).width + 8;

          const xPos = clamp(currentX + 8, 8, width - xW - 8);
          ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${baseAlpha * 0.78})`;
          ctx.fillText(xText, xPos, 16);

          const yPos = clamp(currentY - 6, 26, height - 8);
          ctx.fillText(yText, Math.max(8, width - yW - 6), yPos);
        }

        ctx.restore();
      }

      // Click pulse rings
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i]!;
        const progress = (now - p.born) / 480;
        if (progress >= 1) {
          pulses.splice(i, 1);
          continue;
        }
        const eased = 1 - Math.pow(1 - progress, 3);
        const radius = 6 + eased * 32;
        const alpha = (1 - progress) * s.opacity * 0.7;
        ctx.save();
        ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
        ctx.lineWidth = Math.max(1, s.thickness);
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const settled =
        Math.abs(targetVis - visibleAlpha) < 0.004 &&
        Math.abs(pointerX - currentX) < 0.15 &&
        Math.abs(pointerY - currentY) < 0.15 &&
        Math.abs(targetLock - lockAlpha) < 0.004 &&
        pulses.length === 0 &&
        !(s.targetEffect === "glitch" && lockAlpha > 0.1 && !reducedMotion);

      if (!settled) {
        raf = requestAnimationFrame(render);
      } else {
        lastTs = 0;
      }
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };
    wakeRef.current = wake;

    if (settingsRef.current.hideCursor) {
      cursorOwner.style.cursor = "none";
    }

    resize();
    const ro = host ? new ResizeObserver(resize) : null;
    if (ro && host) ro.observe(host);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    (host ?? document).addEventListener("pointerleave", onPointerLeave);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      (host ?? document).removeEventListener("pointerleave", onPointerLeave);
      if (settingsRef.current.hideCursor) {
        cursorOwner.style.cursor = "";
      }
      wakeRef.current = null;
    };
  }, [containerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none ${containerRef ? "absolute inset-0" : "fixed inset-0"} z-20 ${className}`}
      style={{
        mixBlendMode: blendMode,
        ...style,
      }}
    />
  );
}

"use client";

import { useEffect, useRef } from "react";
import { buildRobot, createStage } from "./robot-model";
import type { RobotExpression } from "./robot-types";

type CanvasProps = {
  expression: RobotExpression;
  /** Target arah pandang ternormalisasi -1..1. null berarti kembali ke posisi netral. */
  pointerTarget: { x: number; y: number } | null;
  visible: boolean;
  /** Mode ringan untuk perangkat sentuh: DPR rendah dan gerak idle lebih kecil. */
  lite: boolean;
  onReady: () => void;
  onFallback: () => void;
};

/**
 * Robot SENTRA 3D dalam wadah kecil (halaman Masuk). Memakai model yang sama dengan latar landing,
 * tanpa alas, latar transparan, loop berhenti saat tidak terlihat, dan sumber daya GPU dibersihkan.
 */
export function SentraRobotCanvas({ expression, pointerTarget, visible, lite, onReady, onFallback }: CanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef(pointerTarget);
  const exprRef = useRef(expression);
  const visibleRef = useRef(visible);
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    targetRef.current = pointerTarget;
    exprRef.current = expression;
    visibleRef.current = visible;
    wakeRef.current?.();
  }, [pointerTarget, expression, visible]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.robotCanvas = "webgl";
    host.appendChild(canvas);

    let stage: ReturnType<typeof createStage>;
    try {
      stage = createStage(canvas, { lite });
    } catch {
      canvas.remove();
      onFallback();
      return;
    }
    const { renderer, scene, camera } = stage;
    const rig = buildRobot({ logoUrl: "/branding/logo-tiara-nusa.webp" });
    rig.pedestal.visible = false;
    rig.root.position.y = 0.35;
    scene.add(rig.root);
    camera.position.set(-0.9, 1.4, 9.2);
    camera.lookAt(0, 0.25, 0);

    let disposed = false;
    let running = false;
    let readySent = false;
    let raf = 0;
    let last = performance.now() / 1000;
    const start = last;
    const look = { x: 0, y: 0 };

    const size = () => {
      const w = Math.max(120, host.clientWidth || 240);
      const h = Math.max(120, host.clientHeight || 260);
      renderer.setSize(w, h, false);
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    size();

    const frame = () => {
      if (disposed) return;
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, now - last);
      last = now;
      const target = targetRef.current ?? { x: 0, y: 0 };
      const k = 1 - Math.exp(-(targetRef.current ? 7 : 3.2) * dt);
      look.x += (target.x - look.x) * k;
      look.y += (target.y - look.y) * k;
      rig.setExpression(exprRef.current);
      const t = (now - start) * (lite ? 0.7 : 1);
      rig.update(dt, t, look, false);
      rig.body.rotation.y = -0.18 + look.x * 0.12;
      rig.head.rotation.y = -0.1 + look.x * 0.45;
      rig.head.rotation.x = 0.1 + look.y * 0.18;
      renderer.render(scene, camera);
      if (!readySent) {
        readySent = true;
        host.dataset.webgl = "ready";
        onReady();
      }
      if (visibleRef.current && !document.hidden) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const wake = () => {
      if (running || disposed) return;
      running = true;
      last = performance.now() / 1000;
      raf = requestAnimationFrame(frame);
    };
    wakeRef.current = wake;
    wake();

    const onLost = (e: Event) => {
      e.preventDefault();
      if (!disposed) onFallback();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { size(); wake(); }) : null;
    ro?.observe(host);
    document.addEventListener("visibilitychange", wake);

    return () => {
      disposed = true;
      wakeRef.current = null;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", onLost);
      rig.dispose();
      stage.dispose();
      canvas.remove();
      delete host.dataset.webgl;
    };
  }, [lite, onFallback, onReady]);

  return <div ref={hostRef} className="sentra-robot-canvas-host" aria-hidden="true" />;
}

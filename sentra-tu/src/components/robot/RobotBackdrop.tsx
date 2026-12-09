"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SentraRobotPoster } from "./SentraRobotPoster";
import type { RobotExpression } from "./robot-types";

type Expressions = { hero: RobotExpression; journey: RobotExpression; summary: RobotExpression };

type Greetings = { hero: string; journey: string; summary: string };

type Props = {
  expressions: Expressions;
  /** Kalimat sapaan yang muncul di dekat robot saat robot diklik, sesuai bagian yang sedang dilihat. */
  greetings: Greetings;
  /** Nomor tahap aktif (01 sampai 07) yang tampil di layar wajah selama robot berada di alur kerja. */
  deskCode: string;
  logoUrl?: string;
};

type Shot = { r: number; y: number; look: number; az: number; body: number; yaw: number; pitch: number; roll: number };

// Kamera agak dari atas dan samping agar robot terlihat isometrik, lalu mendekat ke kepala di alur kerja.
const SHOTS: Record<"hero" | "journey" | "summary", Shot> = {
  hero: { r: 11.6, y: 3.0, look: 0.3, az: -0.35, body: -0.22, yaw: -0.22, pitch: 0.14, roll: 0.2 },
  journey: { r: 9.6, y: 2.6, look: 0.9, az: -0.25, body: -0.28, yaw: -0.2, pitch: 0.1, roll: 0.04 },
  summary: { r: 10.4, y: 2.4, look: 0.45, az: -0.15, body: -0.12, yaw: -0.05, pitch: 0.06, roll: 0 },
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a: Shot, b: Shot, t: number): Shot => {
  const out = {} as Shot;
  (Object.keys(a) as (keyof Shot)[]).forEach(k => {
    out[k] = a[k] + (b[k] - a[k]) * t;
  });
  return out;
};

function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Satu canvas penuh di belakang landing. Robot keramik berdiri di alas, kamera bergerak mengikuti scroll
 * (beranda, alur kerja, ringkasan), kepala dan mata mengikuti kursor, dan render berhenti saat tidak terlihat.
 */
export function RobotBackdrop({ expressions, greetings, deskCode, logoUrl = "/branding/logo-tiara-nusa.webp" }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ expressions, deskCode, deskChangedAt: -10 });
  const wakeRef = useRef<(() => void) | null>(null);
  const [mode, setMode] = useState<"loading" | "webgl" | "poster">("loading");
  const hitRef = useRef<HTMLButtonElement | null>(null);
  const bubbleRef = useRef<HTMLParagraphElement | null>(null);
  const sectionRef = useRef<"hero" | "journey" | "summary">("hero");
  const talkRef = useRef({ open: false, until: 0, section: "hero" as "hero" | "journey" | "summary" });
  const [talk, setTalk] = useState<{ open: boolean; section: "hero" | "journey" | "summary" }>({ open: false, section: "hero" });

  const closeTalk = useCallback(() => {
    talkRef.current.open = false;
    if (bubbleRef.current) delete bubbleRef.current.dataset.placed;
    setTalk(t => (t.open ? { ...t, open: false } : t));
  }, []);

  const toggleTalk = () => {
    if (talkRef.current.open) {
      closeTalk();
      return;
    }
    const section = sectionRef.current;
    talkRef.current = { open: true, until: performance.now() / 1000 + 6, section };
    setTalk({ open: true, section });
    wakeRef.current?.();
  };

  // Lapisan klik baru ada setelah WebGL siap; gambar satu frame lagi agar posisinya terisi (juga saat gerak dikurangi).
  useEffect(() => {
    if (mode === "webgl") wakeRef.current?.();
  }, [mode]);

  useEffect(() => {
    if (!talk.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTalk();
    };
    const timer = window.setTimeout(closeTalk, 6000);
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [talk.open, closeTalk]);

  useEffect(() => {
    const prev = propsRef.current;
    propsRef.current = {
      expressions,
      deskCode,
      deskChangedAt: deskCode !== prev.deskCode ? performance.now() / 1000 : prev.deskChangedAt,
    };
    wakeRef.current?.();
  }, [expressions, deskCode]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (!webglAvailable()) {
      setMode("poster");
      return;
    }
    let disposed = false;
    let cleanup = () => {};

    import("./robot-model")
      .then(({ buildRobot, createStage, projectRobot }) => {
        if (disposed) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
        const coarse = window.matchMedia("(pointer: coarse)").matches;
        const canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        canvas.className = "robot-backdrop-canvas";
        host.appendChild(canvas);

        let stage: ReturnType<typeof createStage>;
        try {
          stage = createStage(canvas, { lite: coarse });
        } catch {
          canvas.remove();
          setMode("poster");
          return;
        }
        const { renderer, scene, camera } = stage;
        const rig = buildRobot({ logoUrl });
        scene.add(rig.root);

        const pointer = { x: 0, y: 0 };
        const look = { x: 0, y: 0 };
        let blend = { journey: 0, summary: 0 };
        let shown = { journey: 0, summary: 0 };
        // Geser vertikal tambahan (px) supaya kepala robot sejajar kartu aktif di alur kerja, di bawah bar tahap.
        let liftY = 0;
        let baseX = 0;
        let baseY = 0;
        const applyOffset = () => {
          const w = window.innerWidth;
          const h = window.innerHeight;
          camera.setViewOffset(w, h, baseX, baseY + liftY, w, h);
          camera.updateProjectionMatrix();
        };
        let visible = true;
        let running = false;
        let raf = 0;
        let last = performance.now() / 1000;
        const start = last;

        // Area klik dan gelembung mengikuti posisi robot di layar setiap frame.
        const place = (inSummary: boolean, inJourney: boolean) => {
          const hit = hitRef.current;
          if (!hit) return;
          const w = window.innerWidth;
          const h = window.innerHeight;
          const section = inSummary ? "summary" : inJourney ? "journey" : "hero";
          sectionRef.current = section;
          // Di layar sempit robot berada di belakang daftar meja, jadi hanya bisa diklik di bagian beranda.
          const allowed = visible && (w >= 960 || section === "hero");
          const box = projectRobot(rig, camera, w, h);
          let top = box.headTop;
          const bar = document.querySelector<HTMLElement>(".journey-progress-bar");
          if (bar) {
            const rb = bar.getBoundingClientRect();
            if (rb.bottom > 0 && rb.top < h && rb.left < box.right && rb.right > box.left) top = Math.max(top, rb.bottom + 6);
          }
          const header = document.querySelector<HTMLElement>(".site-header");
          if (header) top = Math.max(top, header.getBoundingClientRect().bottom + 4);
          if (w < 680) {
            const copy = document.querySelector<HTMLElement>(".sentra-hero-copy");
            if (copy) top = Math.max(top, copy.getBoundingClientRect().bottom + 4);
          }
          let bottom = Math.min(box.bottom, h);
          // Footer ada di atas canvas: area klik robot tidak boleh menutupi tautan dan sakelar di footer.
          const footer = document.querySelector<HTMLElement>(".school-footer");
          if (footer) bottom = Math.min(bottom, footer.getBoundingClientRect().top - 4);
          const left = Math.max(0, box.left);
          const right = Math.min(w, box.right);
          if (!allowed || bottom - top < 40 || right - left < 40) {
            hit.style.display = "none";
            if (talkRef.current.open) closeTalk();
            return;
          }
          hit.style.display = "block";
          hit.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
          hit.style.width = `${Math.round(right - left)}px`;
          hit.style.height = `${Math.round(bottom - top)}px`;
          if (talkRef.current.open && talkRef.current.section !== section) closeTalk();
          const bubble = bubbleRef.current;
          if (bubble && talkRef.current.open) {
            const bw = bubble.offsetWidth;
            const bh = bubble.offsetHeight;
            let bx: number;
            let by: number;
            let side: "left" | "top";
            if (w >= 680 && box.left - bw - 16 >= 12) {
              bx = box.left - bw - 4;
              by = Math.max(top, box.headTop + (box.headBottom - box.headTop) * 0.15);
              side = "left";
            } else {
              bx = Math.min(w - bw - 12, Math.max(12, box.headX - bw / 2));
              by = Math.max(top - bh - 12, 8);
              side = "top";
            }
            by = Math.min(by, h - bh - 12);
            bubble.style.transform = `translate(${Math.round(bx)}px, ${Math.round(by)}px)`;
            bubble.dataset.side = side;
            bubble.dataset.placed = "1";
          }
        };

        const resize = () => {
          const w = window.innerWidth;
          const h = window.innerHeight;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          baseX = w >= 680 ? -w * (w >= 960 ? 0.23 : 0.2) : 0;
          baseY = w >= 680 ? 0 : -h * 0.3;
          if (w < 680) liftY = 0;
          applyOffset();
        };

        const measure = () => {
          const vh = window.innerHeight;
          const journey = document.getElementById("perjalanan");
          const summary = document.getElementById("ringkasan-akhir");
          blend = {
            journey: journey ? clamp01((vh * 0.8 - journey.getBoundingClientRect().top) / (vh * 0.6)) : 0,
            summary: summary ? clamp01((vh * 0.85 - summary.getBoundingClientRect().top) / (vh * 0.55)) : 0,
          };
          // Footer menutup canvas: berhenti merender setelah ringkasan lewat.
          visible = summary ? summary.getBoundingClientRect().bottom > -40 : true;
        };

        const frame = () => {
          if (disposed) return;
          const now = performance.now() / 1000;
          const dt = Math.min(0.05, now - last);
          last = now;
          const still = reduce.matches;
          const k = still ? 1 : 1 - Math.pow(0.92, dt * 60);
          shown = {
            journey: shown.journey + (blend.journey - shown.journey) * k,
            summary: shown.summary + (blend.summary - shown.summary) * k,
          };
          const kp = still ? 1 : 1 - Math.pow(0.94, dt * 60);
          look.x += (pointer.x - look.x) * kp;
          look.y += (pointer.y - look.y) * kp;

          const shot = mix(mix(SHOTS.hero, SHOTS.journey, ease(shown.journey)), SHOTS.summary, ease(shown.summary));
          const mobile = window.innerWidth < 680;
          const r = shot.r * (mobile ? 1.45 : 1);
          camera.position.set(Math.sin(shot.az) * r + look.x * 0.25, shot.y - look.y * 0.1, Math.cos(shot.az) * r);
          camera.lookAt(0, shot.look, 0);

          const { expressions: ex, deskCode: code, deskChangedAt } = propsRef.current;
          const inSummary = shown.summary > 0.5;
          const inJourney = !inSummary && shown.journey > 0.5;
          const talking = talkRef.current.open && now < talkRef.current.until;
          rig.setExpression(talking ? "wave" : inSummary ? ex.summary : inJourney ? ex.journey : ex.hero);
          if (talking) rig.face.set("eyes");
          else if (inSummary) rig.face.set("check");
          // Selama di alur kerja, layar wajah selalu menampilkan nomor tahap aktif.
          else if (inJourney) rig.face.set("code", code);
          else rig.face.set("eyes");

          const t = still ? 0 : now - start;
          rig.update(dt, t, look, still);
          rig.body.rotation.y = shot.body + look.x * 0.12;
          rig.head.rotation.y = shot.yaw + look.x * 0.45;
          rig.head.rotation.x = shot.pitch + look.y * 0.18 + (still ? 0 : Math.sin(0.9 * t) * 0.02);
          rig.head.rotation.z += shot.roll;

          // Alur kerja (layar lebar): kepala robot mengikuti tepi atas kartu aktif dan tidak pernah
          // masuk ke balik bar tahap yang menempel di atas.
          let liftTarget = 0;
          if (window.innerWidth >= 680) {
            const jw = ease(shown.journey) * (1 - ease(shown.summary));
            if (jw > 0.01) {
              const vw = window.innerWidth;
              const vh = window.innerHeight;
              camera.updateMatrixWorld();
              const box = projectRobot(rig, camera, vw, vh);
              const card = document.querySelector<HTMLElement>(".desk-row.is-active");
              const bar = document.querySelector<HTMLElement>(".journey-progress-bar");
              // Bar belum menempel: kepala sejajar tepi atas kartu aktif (kartu 01 saat baru masuk).
              // Bar sudah menempel: kepala tetap tepat di bawah bar supaya posisi robot konsisten.
              const barBox = bar?.getBoundingClientRect();
              const stuck = !!bar?.classList.contains("is-stuck");
              let desired = card ? card.getBoundingClientRect().top + 8 : box.headTop;
              if (barBox) desired = stuck ? barBox.bottom + 32 : Math.max(desired, barBox.bottom + 28);
              desired = Math.min(desired, vh * 0.55);
              liftTarget = (liftY + box.headTop - desired) * jw;
            }
            liftTarget = Math.max(-window.innerHeight * 0.4, Math.min(window.innerHeight * 0.1, liftTarget));
            const kl = still ? 1 : 1 - Math.pow(0.85, dt * 60);
            liftY += (liftTarget - liftY) * kl;
            if (Math.abs(liftTarget - liftY) < 0.3) liftY = liftTarget;
            applyOffset();
          }

          renderer.render(scene, camera);
          place(inSummary, inJourney);
          if (host.dataset.webgl !== "ready") {
            host.dataset.webgl = "ready";
            setMode("webgl");
          }

          const settling =
            Math.abs(shown.journey - blend.journey) > 0.001 ||
            Math.abs(shown.summary - blend.summary) > 0.001 ||
            Math.abs(look.x - pointer.x) > 0.001 ||
            Math.abs(look.y - pointer.y) > 0.001 ||
            Math.abs(liftTarget - liftY) > 0.3;
          if (!visible) {
            place(inSummary, inJourney);
          }
          if (visible && !document.hidden && (!still || settling || talking || now - deskChangedAt < 2)) {
            raf = requestAnimationFrame(frame);
          } else {
            running = false;
          }
        };

        const wake = () => {
          if (running || disposed) return;
          running = true;
          last = performance.now() / 1000;
          raf = requestAnimationFrame(frame);
        };
        wakeRef.current = wake;

        const onScroll = () => {
          measure();
          wake();
        };
        const onResize = () => {
          resize();
          measure();
          wake();
        };
        const onPointer = (e: PointerEvent) => {
          if (e.pointerType !== "mouse") return;
          pointer.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
          pointer.y = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
          wake();
        };
        const onLost = (e: Event) => {
          e.preventDefault();
          setMode("poster");
        };

        resize();
        measure();
        wake();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onResize);
        window.addEventListener("pointermove", onPointer, { passive: true });
        document.addEventListener("visibilitychange", wake);
        reduce.addEventListener("change", wake);
        canvas.addEventListener("webglcontextlost", onLost);

        cleanup = () => {
          cancelAnimationFrame(raf);
          wakeRef.current = null;
          window.removeEventListener("scroll", onScroll);
          window.removeEventListener("resize", onResize);
          window.removeEventListener("pointermove", onPointer);
          document.removeEventListener("visibilitychange", wake);
          reduce.removeEventListener("change", wake);
          canvas.removeEventListener("webglcontextlost", onLost);
          rig.dispose();
          stage.dispose();
          canvas.remove();
          delete host.dataset.webgl;
        };
      })
      .catch(() => {
        if (!disposed) setMode("poster");
      });

    return () => {
      disposed = true;
      cleanup();
    };
  }, [logoUrl, closeTalk]);

  return (
    <>
      <div ref={hostRef} className={`robot-backdrop is-${mode}`} aria-hidden="true">
        {mode === "poster" ? (
          <div className="robot-backdrop-poster">
            <SentraRobotPoster expression={expressions.hero} size="lg" staticOnly />
          </div>
        ) : null}
      </div>
      {mode === "webgl" ? (
        <div className="robot-talk-layer">
          <button
            ref={hitRef}
            type="button"
            className="robot-hit"
            aria-label="Sapa Sentra, pemandu SENTRA"
            aria-expanded={talk.open}
            aria-controls="robot-bubble"
            onClick={toggleTalk}
          />
          <p
            ref={bubbleRef}
            id="robot-bubble"
            className={`robot-bubble${talk.open ? " is-open" : ""}`}
            role="status"
            aria-live="polite"
          >
            {talk.open ? (
              <>
                <strong>Hai, aku Sentra!</strong> {greetings[talk.section]}
              </>
            ) : null}
          </p>
        </div>
      ) : null}
    </>
  );
}

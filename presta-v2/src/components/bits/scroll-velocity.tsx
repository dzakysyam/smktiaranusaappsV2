"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./bits.css";

/**
 * Pita teks bergerak yang dipercepat oleh kecepatan gulir halaman.
 * Props mengikuti komponen "Scroll Velocity" dari React Bits (reactbits.dev, lisensi MIT + Commons Clause),
 * tetapi implementasinya ditulis ulang tanpa dependensi (tanpa motion/framer): pegas sederhana + requestAnimationFrame.
 * - Berhenti saat tidak terlihat di layar atau tab disembunyikan.
 * - prefers-reduced-motion: tampil statis, tanpa animasi.
 */
export type ScrollVelocityProps = {
  readonly texts: readonly string[];
  /** Kecepatan dasar dalam piksel per detik. */
  readonly velocity?: number;
  readonly className?: string;
  readonly damping?: number;
  readonly stiffness?: number;
  readonly numCopies?: number;
  readonly velocityMapping?: { input: [number, number]; output: [number, number] };
  readonly fontWeight?: number;
  /** Ukuran huruf desktop dalam piksel; di ponsel otomatis diperkecil lewat CSS clamp. */
  readonly fontSize?: number;
  readonly skewWithVelocity?: number;
  readonly scaleWithVelocity?: number;
  readonly parallaxClassName?: string;
  readonly scrollerClassName?: string;
  readonly parallaxStyle?: CSSProperties;
  readonly scrollerStyle?: CSSProperties;
};

function petakan(v: number, [i0, i1]: [number, number], [o0, o1]: [number, number]) {
  const t = Math.min(1, Math.max(0, (v - i0) / (i1 - i0 || 1)));
  return o0 + t * (o1 - o0);
}

function Baris({ teks, arah, p }: { teks: string; arah: 1 | -1; p: Required<Pick<ScrollVelocityProps, "velocity" | "damping" | "stiffness" | "numCopies" | "velocityMapping" | "skewWithVelocity" | "scaleWithVelocity">> & ScrollVelocityProps }) {
  const scroller = useRef<HTMLDivElement>(null);
  const salinan = useRef<HTMLSpanElement>(null);
  const wadah = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scroller.current;
    const satu = salinan.current;
    if (!el || !satu) return;
    const elemen: HTMLDivElement = el;
    let lebar = satu.offsetWidth;
    const ro = new ResizeObserver(() => (lebar = satu.offsetWidth));
    ro.observe(satu);

    let x = 0;
    let kecepatanGulir = 0; // nilai pegas
    let lajuPegas = 0;
    let yLalu = window.scrollY;
    let tLalu = performance.now();
    let id = 0;
    let terlihat = true;
    let arahKini: 1 | -1 = 1;

    const io = new IntersectionObserver(([e]) => {
      terlihat = Boolean(e?.isIntersecting);
      if (terlihat && !id) {
        tLalu = performance.now();
        id = requestAnimationFrame(langkah);
      }
    });
    if (wadah.current) io.observe(wadah.current);

    function langkah(t: number) {
      id = 0;
      if (!terlihat || document.hidden) return;
      const dt = Math.min(0.064, (t - tLalu) / 1000);
      tLalu = t;
      const y = window.scrollY;
      const mentah = dt > 0 ? (y - yLalu) / dt : 0;
      yLalu = y;
      // pegas teredam menuju kecepatan gulir mentah
      const percepatan = (p.stiffness * (mentah - kecepatanGulir) - p.damping * lajuPegas) / 100;
      lajuPegas += percepatan * dt * 60;
      kecepatanGulir += lajuPegas * dt;
      const faktor = Math.sign(kecepatanGulir) * petakan(Math.abs(kecepatanGulir), p.velocityMapping.input, p.velocityMapping.output);
      if (faktor < 0) arahKini = -1;
      else if (faktor > 0) arahKini = 1;
      let gerak = arah * arahKini * p.velocity * dt;
      gerak += gerak * Math.abs(faktor);
      x -= gerak;
      if (lebar > 0) {
        x = ((x % lebar) + lebar) % lebar;
        x -= lebar;
      }
      const miring = p.skewWithVelocity ? Math.max(-12, Math.min(12, faktor * p.skewWithVelocity)) : 0;
      const skala = p.scaleWithVelocity ? 1 + Math.min(0.2, Math.abs(faktor) * p.scaleWithVelocity * 0.05) : 1;
      elemen.style.transform = `translate3d(${x.toFixed(2)}px,0,0) skewX(${miring.toFixed(2)}deg) scale(${skala.toFixed(3)})`;
      id = requestAnimationFrame(langkah);
    }
    const saatTerlihat = () => {
      if (!document.hidden && !id) {
        tLalu = performance.now();
        id = requestAnimationFrame(langkah);
      }
    };
    document.addEventListener("visibilitychange", saatTerlihat);
    id = requestAnimationFrame(langkah);
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", saatTerlihat);
    };
  }, [arah, p.velocity, p.damping, p.stiffness, p.velocityMapping, p.skewWithVelocity, p.scaleWithVelocity]);

  return (
    <div ref={wadah} className={`bits-sv-parallax ${p.parallaxClassName ?? ""}`} style={p.parallaxStyle}>
      <div ref={scroller} className={`bits-sv-scroller ${p.scrollerClassName ?? ""}`} style={p.scrollerStyle}>
        {Array.from({ length: p.numCopies }, (_, i) => (
          <span key={i} ref={i === 0 ? salinan : undefined} className={`bits-sv-teks ${p.className ?? ""}`}>
            {teks}&nbsp;
          </span>
        ))}
      </div>
    </div>
  );
}

export function ScrollVelocity(props: ScrollVelocityProps) {
  const p = {
    velocity: 100,
    damping: 50,
    stiffness: 400,
    numCopies: 6,
    velocityMapping: { input: [0, 1000] as [number, number], output: [0, 5] as [number, number] },
    skewWithVelocity: 0,
    scaleWithVelocity: 0,
    ...props,
  };
  const [diam, setDiam] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setDiam(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  const gaya = { ["--sv-ukuran" as string]: `${props.fontSize ?? 80}px`, ["--sv-tebal" as string]: props.fontWeight ?? 700 } as CSSProperties;
  return (
    <section className={`bits-sv ${diam ? "is-diam" : ""}`} style={gaya} aria-label={props.texts.join(", ")}>
      <div aria-hidden="true">
        {diam
          ? props.texts.map((t) => <p key={t} className={`bits-sv-statis ${props.className ?? ""}`}>{t}</p>)
          : props.texts.map((t, i) => <Baris key={`${t}-${i}`} teks={t} arah={i % 2 === 0 ? 1 : -1} p={p} />)}
      </div>
    </section>
  );
}

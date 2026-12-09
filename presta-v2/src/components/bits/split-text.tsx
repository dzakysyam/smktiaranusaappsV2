"use client";

import { createElement, useEffect, useRef, useState, type CSSProperties } from "react";
import "./bits.css";

/**
 * Judul yang muncul per huruf atau per kata, sekali saja saat pertama terlihat.
 * Mengikuti pola "Split Text" dari React Bits, ditulis ulang dengan CSS (tanpa GSAP SplitText).
 * Pembaca layar membaca teks utuh lewat aria-label; saat reduced motion aktif teks langsung tampil.
 */
export function SplitText({
  text,
  tag = "h1",
  className = "",
  splitType = "words",
  delay = 40,
  duration = 0.55,
  sorot = [],
}: {
  readonly text: string;
  readonly tag?: "h1" | "h2" | "h3" | "p" | "span";
  readonly className?: string;
  readonly splitType?: "chars" | "words";
  readonly delay?: number;
  readonly duration?: number;
  /** Kata yang diberi kelas is-sorot (untuk warna aksen), dicocokkan tanpa tanda baca. */
  readonly sorot?: readonly string[];
}) {
  const ref = useRef<HTMLElement>(null);
  const [mulai, setMulai] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        setMulai(true);
        io.disconnect();
      }
    }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const potong = splitType === "chars" ? Array.from(text) : text.split(/(\s+)/);
  let i = 0;
  const anak = potong.map((b, k) => {
    if (/^\s+$/.test(b)) return <span key={k}>{b}</span>;
    const gaya = { ["--i" as string]: i++, animationDuration: `${duration}s`, animationDelay: `${(i - 1) * delay}ms` } as CSSProperties;
    const disorot = sorot.includes(b.replace(/[.,!?;:]/g, ""));
    return <span key={k} className={`bits-split-bagian${disorot ? " is-sorot" : ""}`} style={gaya}>{b}</span>;
  });
  return createElement(tag, { ref, className: `bits-split ${mulai ? "is-mulai" : ""} ${className}`, "aria-label": text }, <span aria-hidden="true">{anak}</span>);
}

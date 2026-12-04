"use client";

import { useEffect, useRef, useState } from "react";

type TypewriterTextProps = {
  text: string;
  className?: string;
  /** Jeda per karakter dalam milidetik. Default 28 ms (~1,4 detik untuk 50 karakter). */
  charDelayMs?: number;
};

/**
 * Efek ketik satu kali untuk kalimat penjelas hero.
 *
 * - Teks lengkap langsung tersedia pada SSR, saat JavaScript mati, dan saat
 *   `prefers-reduced-motion: reduce` aktif.
 * - Pembaca layar membaca satu kalimat lengkap lewat lapisan `.sr-only` saja.
 * - Lapisan hantu tak terlihat menahan tinggi dan pembungkusan baris sehingga
 *   posisi tombol CTA di bawahnya tidak pernah bergeser (CLS = 0).
 * - Kursor ketik otomatis hilang setelah kalimat selesai ditampilkan.
 */
export function TypewriterText({ text, className, charDelayMs = 20 }: TypewriterTextProps) {
  const [visibleCount, setVisibleCount] = useState(text.length);
  const [typing, setTyping] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current || typeof window === "undefined") return;
    startedRef.current = true;

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reduced || text.length === 0) {
      return;
    }

    let index = 0;
    let timerId: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      setTyping(true);
      setVisibleCount(0);
      timerId = window.setInterval(() => {
        index += 1;
        setVisibleCount(index);
        if (index >= text.length) {
          if (timerId !== null) window.clearInterval(timerId);
          setTyping(false);
        }
      }, charDelayMs);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearInterval(timerId);
    };
  }, [text, charDelayMs]);

  const shown = text.slice(0, visibleCount);

  return (
    <p className={`typewriter-wrap${className ? ` ${className}` : ""}`}>
      <span className="sr-only">{text}</span>
      <span className="typewriter-reserve" aria-hidden="true">
        {text}
      </span>
      <span
        className={`typewriter-live${typing ? " is-typing" : ""}`}
        aria-hidden="true"
        data-typing={typing ? "true" : "false"}
      >
        {shown}
        {typing ? <span className="typewriter-caret" /> : null}
      </span>
    </p>
  );
}

type WordStaggerHeadingProps = {
  text: string;
  as?: "h2" | "h3";
  id?: string;
  className?: string;
  /** Jeda kemunculan per kata dalam milidetik. Default 50 ms. */
  staggerMs?: number;
};

/**
 * Animasi kemunculan bertahap per kata satu kali saat heading masuk viewport.
 *
 * - Teks lengkap langsung terbaca pada SSR, saat JavaScript mati, dan saat
 *   `prefers-reduced-motion: reduce` aktif.
 * - Pembaca layar membaca kalimat lengkap satu kali melalui `.sr-only`.
 */
export function WordStaggerHeading({
  text,
  as: Tag = "h2",
  id,
  className,
  staggerMs = 50,
}: WordStaggerHeadingProps) {
  const ref = useRef<HTMLHeadingElement | null>(null);
  const [phase, setPhase] = useState<"static" | "armed" | "revealed">("static");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reduced || typeof IntersectionObserver === "undefined") {
      return;
    }

    const rect = el.getBoundingClientRect();
    const alreadyVisible = rect.top < window.innerHeight * 0.92 && rect.bottom > 0;
    if (alreadyVisible) {
      return;
    }

    const armFrame = window.requestAnimationFrame(() => {
      setPhase("armed");
    });

    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setPhase("revealed");
          observer.disconnect();
        }
      },
      { threshold: 0.2, rootMargin: "0px 0px -8% 0px" },
    );

    observer.observe(el);
    return () => {
      window.cancelAnimationFrame(armFrame);
      observer.disconnect();
    };
  }, []);

  const words = text.trim().split(/\s+/);

  return (
    <Tag
      ref={ref}
      id={id}
      className={`word-stagger-heading${className ? ` ${className}` : ""}`}
      data-stagger-phase={phase}
    >
      <span className="sr-only">{text}</span>
      <span className="word-stagger-visual" aria-hidden="true">
        {words.map((word, index) => (
          <span
            key={`${word}-${index}`}
            className="word-stagger-token"
            style={
              phase === "revealed"
                ? { transitionDelay: `${index * staggerMs}ms` }
                : undefined
            }
          >
            {word}
            {index < words.length - 1 ? "\u00A0" : ""}
          </span>
        ))}
      </span>
    </Tag>
  );
}

'use client';

import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

/**
 * React Bits — BlurText: kata-kata muncul dari buram ke fokus tajam secara bertahap.
 */
export function BlurText({
  text,
  highlightWords = [],
  className = '',
  delayMs = 70,
}: {
  text: string;
  highlightWords?: readonly string[];
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLHeadingElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const words = text.split(/\s+/);
  const hl = new Set(highlightWords.map((w) => w.toLowerCase()));

  return (
    <h1 ref={ref} className={`rb-blur-text ${shown ? 'is-shown' : ''} ${className}`.trim()}>
      {words.map((word, idx) => {
        const clean = word.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const isHl = hl.has(clean);
        return (
          <span
            key={`${word}-${idx}`}
            className={`rb-blur-word${isHl ? ' is-accent' : ''}`}
            style={{ ['--rb-delay' as string]: `${idx * delayMs}ms` }}
          >
            {word}
            {idx < words.length - 1 ? '\u00A0' : ''}
          </span>
        );
      })}
    </h1>
  );
}

/**
 * React Bits — SpotlightCard: kartu interaktif dengan sorotan cahaya mengikuti kursor.
 */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(232, 138, 46, 0.14)',
}: {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  function handleMove(event: MouseEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      className={`rb-spotlight-card ${className}`.trim()}
      style={{ ['--spot-color' as string]: spotlightColor } as CSSProperties}
    >
      {children}
    </div>
  );
}

/**
 * React Bits — CountUp: angka naik halus saat masuk ke layar.
 */
export function CountUp({
  to,
  suffix = '',
  durationMs = 1100,
  className = '',
}: {
  to: number;
  suffix?: string;
  durationMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [val, setVal] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setVal(to);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / durationMs);
          const eased = 1 - Math.pow(1 - t, 3);
          setVal(Math.round(to * eased));
          if (t < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, durationMs]);

  return (
    <span ref={ref} className={`tabular ${className}`.trim()}>
      {val}
      {suffix}
    </span>
  );
}

/**
 * React Bits — AnimatedContent: transisi masuk bertahap saat scroll.
 */
export function AnimatedContent({
  children,
  delayMs = 0,
  className = '',
}: {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`rb-anim-content ${visible ? 'is-visible' : ''} ${className}`.trim()}
      style={{ ['--rb-anim-delay' as string]: `${delayMs}ms` }}
    >
      {children}
    </div>
  );
}

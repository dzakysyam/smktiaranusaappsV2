"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import Snap from "lenis/snap";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MotionConfig, motion } from "motion/react";

gsap.registerPlugin(ScrollTrigger);

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

let activeLenis: Lenis | null = null;
const lenisListeners = new Set<() => void>();

function setActiveLenis(next: Lenis | null) {
  if (activeLenis === next) return;
  activeLenis = next;
  lenisListeners.forEach(listener => listener());
}

function subscribeLenis(listener: () => void) {
  lenisListeners.add(listener);
  return () => {
    lenisListeners.delete(listener);
  };
}

export function useLenisInstance() {
  return useSyncExternalStore(
    subscribeLenis,
    () => activeLenis,
    () => null,
  );
}

/** Satu loop koordinasi Lenis + GSAP ScrollTrigger khusus halaman beranda publik agar ruang kerja tetap ringan */
export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";

  useEffect(() => {
    if (!isLanding || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const instance = new Lenis({
      duration: 1.0,
      easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    instance.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      instance.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    setActiveLenis(instance);

    return () => {
      setActiveLenis(null);
      gsap.ticker.remove(tick);
      instance.destroy();
    };
  }, [isLanding]);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Snap selektif berbasis lenis/snap khusus section naratif beranda publik.
 * Memakai mode proximity agar pengguna bebas berhenti membaca, memperhitungkan
 * sticky header, dan nonaktif otomatis pada layar sempit atau reduced motion.
 */
export function HomepageSnap({
  sectionSelector = "[data-snap-section]",
  headerOffset = 72,
}: {
  sectionSelector?: string;
  headerOffset?: number;
}) {
  const lenis = useLenisInstance();

  useEffect(() => {
    if (!lenis || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let snap: Snap | null = null;
    const unsubscribes: Array<() => void> = [];

    const setup = () => {
      unsubscribes.splice(0).forEach(fn => fn());
      snap?.destroy();
      snap = null;

      if (window.innerWidth < 1024) return;

      const nodes = Array.from(document.querySelectorAll<HTMLElement>(sectionSelector));
      if (nodes.length < 2) return;

      const viewportH = window.innerHeight;
      const eligible = nodes.filter(el => el.offsetHeight <= viewportH * 1.25);
      if (eligible.length < 2) return;

      snap = new Snap(lenis, {
        type: "proximity",
        distanceThreshold: "14%",
        debounce: 280,
        duration: 0.68,
        easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      });

      eligible.forEach((el, idx) => {
        const rawTop = el.getBoundingClientRect().top + window.scrollY;
        const target = idx === 0 ? 0 : Math.max(0, Math.round(rawTop - headerOffset));
        if (snap) unsubscribes.push(snap.add(target));
      });
    };

    const onAnchorClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href*="#"]');
      if (!target) return;
      const hash = target.hash;
      if (!hash || hash.length < 2) return;
      if (target.pathname && target.pathname !== window.location.pathname) return;
      const el = document.querySelector<HTMLElement>(hash);
      if (!el) return;
      event.preventDefault();
      lenis.scrollTo(el, { offset: -headerOffset, duration: 0.85 });
      window.history.pushState(null, "", hash);
    };

    const rafId = window.requestAnimationFrame(setup);
    ScrollTrigger.addEventListener("refresh", setup);
    window.addEventListener("resize", setup);
    document.addEventListener("click", onAnchorClick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ScrollTrigger.removeEventListener("refresh", setup);
      window.removeEventListener("resize", setup);
      document.removeEventListener("click", onAnchorClick);
      unsubscribes.forEach(fn => fn());
      snap?.destroy();
    };
  }, [lenis, sectionSelector, headerOffset]);

  return null;
}

/** Reveal bagian saat scroll dengan GSAP ScrollTrigger (tidak tumpang tindih dengan Motion) */
export function ScrollReveal({
  children,
  className,
  delay = 0,
  y = 18,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!isLanding || !el || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.from(el, {
        y,
        opacity: 0,
        duration: 0.58,
        delay,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: el,
          start: "top 90%",
          once: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, [isLanding, delay, y]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Parallax halus khusus layer media latar belakang, bukan teks atau tombol */
export function HeroParallaxLayer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.innerWidth < 960) return;

    const ctx = gsap.context(() => {
      gsap.to(el, {
        yPercent: 9,
        ease: "none",
        scrollTrigger: {
          trigger: el.parentElement ?? el,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/**
 * MotionCard: pisahkan peran animasi agar tidak bentrok dengan GSAP ScrollReveal.
 * - interactive=true: beri hover/tap halus untuk kartu yang memang interaktif
 * - animateEntrance=true: hanya dipakai untuk kartu di atas lipatan (tanpa ScrollReveal)
 */
export function MotionCard({
  children,
  className,
  index = 0,
  interactive = false,
  animateEntrance = false,
}: {
  children: React.ReactNode;
  className?: string;
  index?: number;
  interactive?: boolean;
  animateEntrance?: boolean;
}) {
  return (
    <motion.article
      className={className}
      initial={animateEntrance ? { opacity: 0, y: 12 } : false}
      animate={animateEntrance ? { opacity: 1, y: 0 } : undefined}
      transition={
        animateEntrance
          ? { duration: 0.4, delay: Math.min(index * 0.05, 0.22), ease: EASE_OUT }
          : undefined
      }
      whileHover={
        interactive
          ? { y: -2, transition: { duration: 0.18, ease: EASE_OUT } }
          : undefined
      }
      whileTap={interactive ? { scale: 0.996 } : undefined}
    >
      {children}
    </motion.article>
  );
}
